// Apache PDFBox 3.0.8, independent parser of the generated XFDF files.
// This tool opens sidecars only. It never writes or modifies a source PDF.
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.io.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.fdf.*;
public class ReadXFDF {
    static String text(String x) {
        return Base64.getEncoder().encodeToString((x==null?"":x).getBytes(StandardCharsets.UTF_8));
    }
    public static void main(String[] args) throws Exception {
        for(String src:args){
            Path in=Path.of(src);
            List<String> table=new ArrayList<>();
            try(FDFDocument f=Loader.loadXFDF(in.toFile())){
                for(FDFAnnotation a:f.getCatalog().getFDF().getAnnotations()){
                    var rect=a.getRectangle();
                    var points=a instanceof FDFAnnotationTextMarkup m ? m.getCoords() :
                       new float[]{rect.getLowerLeftX(),rect.getLowerLeftY(),rect.getUpperRightX(),rect.getUpperRightY()};
                    table.add(String.join("\t",a.getClass().getSimpleName(),String.valueOf(a.getPage()),
                        text(a.getTitle()),text(a.getContents()),Arrays.toString(points)));
                }
            }
            Files.write(in.resolveSibling(in.getFileName()+".pdfbox.tsv"),table,StandardCharsets.UTF_8);
            System.out.println(in.getFileName()+" / "+table.size());
        }
    }
}
