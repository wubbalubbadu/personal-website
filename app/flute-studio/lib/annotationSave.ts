import {stampAnnotations,type AnnotationDocument} from "./annotationDocument";
import {merge} from "./transfer";

/**
 * The text to save for a score's pencil marks (Nov 26). `doc` is what this tab shows, `base` the saved copy it last loaded
 * or wrote, `stored` what is saved now (maybe newer, from another tab). Edits are timed against `base`, then merged into
 * `stored` the way Device transfer merges, so another tab's new marks are kept rather than counted as erased here.
 * Null when the stored text can't be read as marks: the caller leaves it alone and says it couldn't save.
 */
export function annotationSaveText(stored:string|null,doc:AnnotationDocument,base:AnnotationDocument,key:string):string|null{
  let value:unknown;
  try{value=JSON.parse(stored||"null")}catch{return null}
  const readable=value===null||(!!value&&typeof value==="object"&&(value as {version?:unknown}).version===2&&Array.isArray((value as {marks?:unknown}).marks));
  if(!readable)return null;
  const stamped=JSON.stringify(stampAnnotations(doc,base));
  return value===null?stamped:merge(stored,stamped,key);
}
