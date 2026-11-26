/**
 * Focus handling for the shared Dialog (components/Dialog.tsx): which elements Tab can reach, and where Tab goes
 * when it would otherwise leave the dialog. The two decisions are plain functions over plain values, so they are
 * tested without a browser (tests/focus-trap.test.mjs); only `tabbableWithin` touches the DOM.
 */

/** Everything that could take keyboard focus. `isTabbable` then drops the ones Tab should skip. */
export const FOCUSABLE_SELECTOR='a[href],area[href],button,input,select,textarea,summary,iframe,audio[controls],video[controls],[contenteditable]:not([contenteditable="false"]),[tabindex]';

/** What `isTabbable` needs to know about an element. */
export type TabCandidate={disabled?:boolean;tabIndex:number;/** Has a box on the page and is not visibility:hidden. */visible:boolean};

/** Tab stops here: not disabled, not taken out of the tab order with tabindex=-1, and actually on the page. */
export function isTabbable(candidate:TabCandidate):boolean{
  return !candidate.disabled&&candidate.tabIndex>=0&&candidate.visible;
}

/**
 * Where Tab should go inside a trap of `count` tab stops when focus is on stop `current` (-1 when focus is not on
 * any of them: on the dialog itself, on the page behind it, or on something that just went away).
 * Returns the index to focus, or null to leave the key to the browser (a move between two stops inside the trap).
 * With no stops at all it returns -1: keep focus on the dialog itself.
 */
export function nextFocusIndex(count:number,current:number,backward:boolean):number|null{
  if(count<=0)return -1;
  if(current<0||current>=count)return backward?count-1:0;
  if(backward)return current===0?count-1:null;
  return current===count-1?0:null;
}

/** The tab stops inside `root`, in document order, measured now (dialog contents change while it is open). */
export function tabbableWithin(root:HTMLElement):HTMLElement[]{
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(element=>isTabbable({
    disabled:(element as HTMLButtonElement).disabled===true||element.closest("fieldset[disabled]")!==null||element.closest("[inert]")!==null,
    tabIndex:element.tabIndex,
    visible:element.getClientRects().length>0&&getComputedStyle(element).visibility!=="hidden",
  }));
}

/**
 * Gives focus back to the control that opened a menu or panel, or, when that control is hidden, to the phone
 * reader's dots menu (Nov 26). On phone readers the list status and the tools launcher are hidden and pressed from
 * the dots menu, so focusing them would leave focus nowhere you can see or reach.
 */
export function returnFocus(opener:HTMLElement|null|undefined){
  const shown=(el:HTMLElement)=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden";
  const target=opener&&shown(opener)?opener:document.querySelector<HTMLElement>(".phone-more__trigger");
  if(target&&shown(target))target.focus();
}

/** After removing item `index` from a list, the one to focus: the next, else the one before, else none (Nov 26).
 *  `removeKeepingFocus` applies the same rule to the list as redrawn. */
export function neighbourAfterRemoval<T>(items:readonly T[],index:number):T|null{
  if(index<0)return null;
  return items[index+1]??items[index-1]??null;
}

/**
 * Removes something and keeps keyboard focus in the list: on the same control of the next row (or the one before),
 * or on the page's heading (its main area on phones) when the list is now empty. `selector` finds those controls in page order, `self` is the
 * one belonging to the row going away. The controls are looked up again after the page has redrawn, since a row
 * can be drawn afresh when its neighbour goes. Without this, focus sat on a button that no longer exists and the
 * next Tab started from the top of the page. `remove` may return a promise (offline music deletes files first): focus
 * moves once it settles.
 */
export function removeKeepingFocus(selector:string,self:HTMLElement|null,remove:()=>unknown,whenEmpty?:()=>HTMLElement|null){
  const before=[...document.querySelectorAll<HTMLElement>(selector)],index=self?before.indexOf(self):-1;
  const removing=remove();
  // A timeout, not an animation frame: React has redrawn by then, and it still runs in a background tab.
  void Promise.resolve(removing).catch(()=>{}).then(()=>window.setTimeout(()=>{
    const after=[...document.querySelectorAll<HTMLElement>(selector)];
    // The row that followed the removed one now sits at `index`; at the end of the list, the one before.
    const next=index<0?null:after[index]??after[index-1]??null;
    if(next){next.focus();return}
    // `whenEmpty` for a list inside a panel or sheet, so focus stays there; else the heading, or the page's main
    // area when the heading is hidden (phones show the title in the nav bar).
    const heading=document.querySelector<HTMLElement>("main h1"),place=whenEmpty?.()??(heading&&heading.getClientRects().length?heading:document.querySelector<HTMLElement>("main"));
    if(place){if(!place.hasAttribute("tabindex"))place.tabIndex=-1;place.focus({preventScroll:true})}
  },0));
}
