/** Cookie, the studio's mascot, small (the tempo ladder's marker, the request note). */
export function CookieFace({size=24,className}:{size?:number;className?:string}){
  return <svg className={className} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <path d="M12 1.6c5.9 0 10.4 4.3 10.4 10.2S18 22.4 12 22.4 1.6 17.7 1.6 11.8 6.1 1.6 12 1.6Z" fill="#d9a24d" stroke="#ba8135" strokeWidth="1.6"/>
    <circle cx="6.8" cy="7.2" r="1.3" fill="#6c4429"/><circle cx="17.3" cy="8.4" r="1.3" fill="#6c4429"/><circle cx="5.9" cy="15.6" r="1.2" fill="#6c4429"/><circle cx="17.6" cy="17" r="1.2" fill="#6c4429"/>
    <ellipse cx="9.6" cy="11.6" rx=".9" ry="1.1" fill="#292a33"/><ellipse cx="14.4" cy="11.6" rx=".9" ry="1.1" fill="#292a33"/>
    <path d="M10.4 14.4q1.6 1.4 3.2 0" fill="none" stroke="#292a33" strokeWidth="1.1" strokeLinecap="round"/>
  </svg>;
}
