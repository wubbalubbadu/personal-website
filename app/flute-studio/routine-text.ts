import {exerciseCatalog} from "../../content/exercise-catalog";
import type {RoutineItem} from "./practice-data";

/** A step picked from the exercise list keeps the words of the language it was added in; show the current one.
 *  Kept out of practice-data.ts, which the tests load on its own with no imports. */
export function routineText(step:RoutineItem,zh:boolean){const entry=step.ref?exerciseCatalog.find(e=>e.id===step.ref):undefined;return entry?(zh?entry.zhTitle:entry.title):step.text}
