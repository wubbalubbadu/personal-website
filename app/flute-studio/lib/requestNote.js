/** Where request notes go. There is no server: the note opens in the visitor's own email app. */
export const REQUEST_EMAIL="hayliewu0709@gmail.com";

/** Keeps the whole mailto link short enough for every email app to open. */
export const REQUEST_MAX=800;

/** The mailto link for a note. Email bodies need CRLF line breaks (RFC 6068). */
export function requestMailto(subject,note){
  const body=note.trim().replace(/\r\n|\r|\n/g,"\r\n");
  return `mailto:${REQUEST_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
