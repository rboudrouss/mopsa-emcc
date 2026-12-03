/**
 * The page embedded in another (?embed), or a temporary session: opened
 * from a link (#share=, ?open=), or asked for (?temp: a course, a demo).
 * Both keep their files, config and options in memory for the page's
 * lifetime, and neither read nor change the visitor's saved state. The
 * page's settings (theme, layout, backend) stay the visitor's.
 */
const params = new URLSearchParams(location.search);
export const embedded = params.has("embed");
export const fromLink =
  location.hash.startsWith("#share=") || params.getAll("open").some((s) => s.trim());
export const temporary = embedded || fromLink || params.has("temp");
