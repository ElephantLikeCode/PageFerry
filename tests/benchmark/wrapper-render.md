## Before validation, reference-rendering clarification

On the two designated inspection files, keeping the unused placed form
inside the page resource table while removing its drawing instructions made
the PDF renderer use a transparency group even on the now-blank part of a
page. Twenty-six of the twenty-nine visible pages differed by 1–3 RGB
levels. Removing the resource as well as the commands yielded exact pixels.
Report both decisions. Only detach an independently identified outer form
from a page-specific *copy* of its resource table after rejecting any other
use of the same resource name in the actual central streams. Do not modify
or retouch the reference. Keep the exact pixel agreement requirement. Score
a full rejection if this operation would be unsafe.
