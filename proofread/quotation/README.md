# Compare a selection and two copies

Supply three `@reading.Neighbourhood` records to
`@quotation.quoted_context`, from the original and two distinct candidate
locations. Provide up to 512 UTF-16 units on each side. The result is a
pair of adjacent counts for each location, measured in Unicode scalars
after ignoring layout spaces. It assigns no winner. A longer match may
be an author quoting an earlier version of a review.

The comparison can retain a printed hyphen in a word split by one line
break. It never uses this to remove the hyphen, ignore a casing change,
or equate a number range with a word. One location must match for at
least 24 characters on each side. The second needs 24 on one side and
a run containing 12 or more letters on the other. The caller supplies
page positions, section labels and the decision to accept or skip.
