/* PageFerry. Single-shot image proof in an isolated worker.
   Input A is a baseline JPEG preflighted in the caller. B is either
   a progressive JPEG (read only a fixed header and compare every byte
   with the exact regeneration of this JPEG from A) or a lossless RGB
   buffer already inflated in the worker (compare every channel).
   The WebAssembly instance is discarded after one call, including on
   errors. No decoder output or JPEG data can leave the worker. */
#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "jpeglib.h"

#define CAP (16u * 1024u * 1024u)
static unsigned char *src, *dst;
static size_t before, after;

unsigned char *reserve(size_t a, size_t b) {
  if (src || dst || a < 100 || b < 200 || a > CAP || b > CAP) return NULL;
  src = malloc(a+b);
  if (!src) return NULL;
  before=a;
  after=b;
  dst=src+a;
  return src;
}
static void reject(j_common_ptr cinfo) {
  (void)cinfo;
  __builtin_trap();
}
static void warning(j_common_ptr cinfo, int level) {
  if (level < 0) reject(cinfo);
}
static struct jpeg_error_mgr *fail_closed(struct jpeg_error_mgr *e) {
  jpeg_std_error(e);
  e->error_exit=reject;
  e->emit_message=warning;
  e->output_message=reject;
  return e;
}
static unsigned word(unsigned i) {
  return ((unsigned)dst[i]<<8) | (unsigned)dst[i+1];
}
static int dimensions(unsigned w, unsigned h) {
  return w >= 160 && w <= 8192 && h >= 160 && h <= 8192 && w*h <= 12000000;
}
/* Quantization tables in a JPEG are diagonal, while libjpeg exposes
   them in 8 by 8 arrays. Accept only an exact, unique standard profile. */
static int same_table(const JQUANT_TBL *t, const unsigned char *q) {
  if (!t) return 0;
  for (unsigned d=0; d<15; d++) {
    unsigned lo=d<8?0:d-7, hi=d<8?d:7;
    for (unsigned j=lo; j<=hi; j++) {
      unsigned r=(d&1)?j:hi-j+lo;
      if (t->quantval[8*r+d-r]!=*q++) return 0;
    }
  }
  return 1;
}
static int profile(j_compress_ptr w) {
  int selected=0;
  for (int q=60; q<=94; q++) {
    jpeg_set_quality(w,q,TRUE);
    if (!same_table(w->quant_tbl_ptrs[0],dst+25) ||
        !same_table(w->quant_tbl_ptrs[1],dst+94)) continue;
    if (selected) return 0;
    selected=q;
  }
  if (!selected) return 0;
  jpeg_set_quality(w,selected,TRUE);
  return 1;
}
static struct jpeg_destination_mgr sink;
static unsigned char chunk[8192];
static size_t compared;
static void start_chunk(j_compress_ptr w) {
  w->dest->next_output_byte=chunk;
  w->dest->free_in_buffer=sizeof(chunk);
}
static void compare_chunk(j_compress_ptr w,size_t n) {
  if (n>after-compared || memcmp(chunk,dst+compared,n)) reject((j_common_ptr)w);
  compared+=n;
}
static void finish_chunk(j_compress_ptr w) {
  compare_chunk(w,sizeof(chunk)-w->dest->free_in_buffer);
}
static boolean next_chunk(j_compress_ptr w) {
  /* JPEG's entropy encoder may hold the write position locally
     until a scanline is committed. This callback always gets a full
     buffer. Only the last flush uses free_in_buffer. */
  compare_chunk(w,sizeof(chunk));
  start_chunk(w);
  return TRUE;
}

/* A second, independent check for lossless rasters of a page-sized JPEG.
   Model the normalized pixel centres on each axis. A cubic smoothstep
   over one output pixel has at most four nonzero input weights here.
   Derive each row independently; do not estimate any coefficients from
   the candidate's colours. One disagreeing sample rejects the page. */
struct taps {
  int first, length, weight[5];
};
static struct taps *smooth_axis(int input, int output) {
  if (output < 320 || output >= input || 2*output < input) return NULL;
  struct taps *v=calloc(output,sizeof(*v));
  if (!v) return NULL;
  float area=(float)output/(float)input;
  for (int j=0; j<output; j++) {
    int lo=((2*j+1)*input-output)/(2*output)-1;
    if (lo<0) lo=0;
    struct taps *k=v+j;
    k->first=lo;
    k->length=input-lo<5 ? input-lo : 5;
    int centre=0, leftover=256;
    for (int a=0; a<k->length; a++) {
      float dx=((float)(a+lo)+0.5f)*(float)output/(float)input-((float)j+0.5f);
      if (dx<0) dx=-dx;
      if (dx>=1) continue;
      float edge=1.0f-dx;
      int w=(int)(0.5f+256.0f*(edge*edge*(1.0f+2.0f*dx))*area);
      k->weight[a]=w;
      leftover-=w;
      if (w>k->weight[centre]) centre=a;
    }
    k->weight[centre]+=leftover;
    if (k->weight[centre]<0 || k->weight[centre]>256) return NULL;
  }
  return v;
}

static int start_source(j_decompress_ptr r, struct jpeg_error_mgr *errors,
                        unsigned width,unsigned height) {
  r->err=fail_closed(errors);
  jpeg_create_decompress(r);
  jpeg_mem_src(r,src,before);
  if (jpeg_read_header(r,TRUE)!=JPEG_HEADER_OK || r->image_width!=width ||
      r->image_height!=height || r->num_components!=3 || r->data_precision!=8 ||
      r->progressive_mode || r->arith_code || r->jpeg_color_space!=JCS_YCbCr ||
      !r->saw_JFIF_marker || r->saw_Adobe_marker) return 0;
  r->out_color_space=JCS_RGB;
  return jpeg_start_decompress(r) && r->output_components==3 &&
         r->output_width==width && r->output_height==height;
}

static void horizontal(unsigned char *out,const unsigned char *pixels,
                       const struct taps *axis,unsigned width) {
  for (unsigned x=0; x<width; x++) {
    const struct taps *k=axis+x;
    int r=128,g=128,b=128;
    const unsigned char *p=pixels+3*k->first;
    for (int i=0; i<k->length; i++,p+=3) {
      r+=k->weight[i]*p[0];g+=k->weight[i]*p[1];b+=k->weight[i]*p[2];
    }
    *out++=r>>8;*out++=g>>8;*out++=b>>8;
  }
}
int reprint(unsigned width, unsigned height, unsigned u, unsigned v) {
  if (!src || !dst || compared || !dimensions(width,height) ||
      !dimensions(u,v) || u*v*3!=after) return 0;
  struct taps *across=smooth_axis(width,u), *down=smooth_axis(height,v);
  if (!across || !down) return 0;
  struct jpeg_decompress_struct r={0};
  struct jpeg_error_mgr errors;
  if (!start_source(&r,&errors,width,height)) return 0;
  JSAMPROW row=malloc(3*width);
  unsigned char *buf=malloc(5*u*3);
  if (!row || !buf) return 0;
  int read=0;
  for (unsigned y=0; y<v; y++) {
    const struct taps *k=down+y;
    while (read<k->first+k->length) {
      if (jpeg_read_scanlines(&r,&row,1)!=1) return 0;
      horizontal(buf+(read%5)*u*3,row,across,u);
      read++;
    }
    if (read-k->first>5) return 0;
    const unsigned char *p[5];
    for (int i=0;i<k->length;i++) p[i]=buf+((k->first+i)%5)*u*3;
    for (unsigned i=0;i<u*3;i++) {
      int c=128;
      for (int j=0; j<k->length; j++) c+=p[j][i]*k->weight[j];
      if ((c>>8)!=dst[compared++]) return 0;
    }
  }
  return compared==after && (unsigned)read==height &&
         jpeg_finish_decompress(&r) && !errors.num_warnings;
}
int matches(unsigned width, unsigned height) {
  if (!src || !dst || compared || !dimensions(width,height)) return 0;
  if (word(0)!=0xffd8 || word(2)!=0xffe0 || word(4)!=16 ||
      memcmp(dst+6,"JFIF",5) || word(11)!=257 || dst[13]>2 ||
      !word(14) || !word(16) || word(18)!=0 || word(20)!=0xffdb ||
      word(22)!=67 || dst[24] || word(89)!=0xffdb || word(91)!=67 ||
      dst[93]!=1 || word(158)!=0xffc2 || word(160)!=17 ||
      dst[162]!=8 || word(163)!=height || word(165)!=width ||
      dst[167]!=3 || word(after-2)!=0xffd9) return 0;
  struct jpeg_compress_struct w={0};
  struct jpeg_decompress_struct r={0};
  struct jpeg_error_mgr we, re;
  w.err=fail_closed(&we);
  jpeg_create_compress(&w);
  w.image_width=width;
  w.image_height=height;
  w.input_components=3;
  w.in_color_space=JCS_RGB;
  jpeg_set_defaults(&w);
  if (!profile(&w)) return 0;
  w.density_unit=dst[13];w.X_density=word(14);w.Y_density=word(16);
  for (int i=0;i<3;i++) w.comp_info[i].h_samp_factor=w.comp_info[i].v_samp_factor=1;
  jpeg_simple_progression(&w);
  sink.init_destination=start_chunk;
  sink.empty_output_buffer=next_chunk;
  sink.term_destination=finish_chunk;
  w.dest=&sink;
  if (!start_source(&r,&re,width,height)) return 0;
  JSAMPROW row=malloc(width*3);
  if (!row) return 0;
  jpeg_start_compress(&w,TRUE);
  for (unsigned i=0;i<height;i++) {
    if (jpeg_read_scanlines(&r,&row,1)!=1 || jpeg_write_scanlines(&w,&row,1)!=1) return 0;
  }
  if (!jpeg_finish_decompress(&r)) return 0;
  jpeg_finish_compress(&w);
  return compared==after && !we.num_warnings && !re.num_warnings;
}
