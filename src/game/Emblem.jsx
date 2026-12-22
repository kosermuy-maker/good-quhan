// Original miniature enamel charms. Shared ink, ivory rim and specular stroke.
const shapes = {
  shop: <><path fill="#bd7753" d="M9 21h30v20H9z"/><path fill="#ffe7ab" d="M14 26h11v10H14zm15 0h6v15h-6z"/><path fill="#ed947a" d="M5 18l6-10h26l6 10v3q-4 7-10 1-4 5-9 0-5 5-9 0-6 6-10-1Z"/><path fill="#fff0ce" d="M15 21l3-13h5v13q-4 5-8 0m16-13 3 13q-5 5-10 0V8"/></>,
  draw: <><path fill="#7fa9b8" d="M5 12l20-6 8 28-20 6Z"/><path fill="#afa0ce" d="M20 7l22 6-8 29-22-6Z"/><path fill="#fff1b5" d="M30 14q-1 9 6 13-9-1-13 7 1-8-6-13 9 1 13-7Z"/></>,
  moon: <><path fill="#7298b5" d="M6 11q18-7 36 0v25q-18 7-36 0Z"/><path fill="#ffe296" d="M25 12a12 12 0 1 0 10 17q-16 2-10-17Z"/><path fill="#fff" d="m34 11 2 5 4 2-5 2-2 5-1-5-5-2 5-2Z"/></>,
  events: <><path fill="#ffdda1" d="M19 39q-7-2-6-12L9 8l10 6q7-3 13 0l8-7-3 21q0 8-8 11Z"/><path fill="#e98e68" d="M12 19q13 6 26 0l-1 9q-12 6-24 0Z"/><circle fill="#fff6b5" cx="25" cy="26" r="5"/><path d="M24 6V3m-6 34-4 5m16-5 4 5"/></>,
  gifts: <><path fill="#e78c7a" d="M8 19h32v21H8Z"/><path fill="#ffd58c" d="M5 14h38v9H5zm15 0h8v26h-8Z"/><path fill="#fff0bd" d="M24 14C6 16 9-6 24 14c15-20 18 2 0 0Z"/></>,
  memories: <><path fill="#b47a60" d="M4 14 29 5l9 28-25 8Z"/><path fill="#fff1cb" d="M15 7l28 6-6 30-28-6Z"/><path fill="#81b6bf" d="M18 12l20 5-4 16-20-5Z"/><path fill="#aac18a" d="m14 28 9-9 4 7 4-2 3 9Z"/><circle fill="#fff" cx="32" cy="20" r="2"/></>,
  map: <><path fill="#f5d694" d="m5 11 13-5 13 6 12-5v30l-12 5-13-6-13 5Z"/><path fill="#96bf9e" d="M18 6v30l13 6V12Z"/><path strokeDasharray="2 4" d="M9 30q4-14 13-5t16-7"/><path d="m32 13 7 7m0-7-7 7"/></>,
  wallet: <><path d="M18 12V6q6-4 12 0v6"/><rect x="7" y="10" width="34" height="32" rx="10" fill="#b57451"/><path fill="#e8ac73" d="M7 23V15q17-10 34 0v8q-17 9-34 0Z"/><path fill="#ffdf90" d="M21 22h6v9h-6z"/><path d="M14 33h20"/></>,
  notes: <><path fill="#79a899" d="M4 10h40v30H4z"/><path fill="#fff0ca" d="M5 7q10-3 19 3 9-6 19-3v28q-10-3-19 3-9-6-19-3Zm19 3v28"/><path fill="#df8a79" d="M31 8v16l4-4 3 3V7Z"/><path d="m10 16 9 1m-9 5 9 1"/></>,
  focus: <><path fill="#d5eae9" d="M12 8h24q0 12-10 16 10 6 10 16H12q0-10 10-16Q12 20 12 8Z"/><path fill="#efa756" d="M16 16h16l-8 7Zm8 14 9 9H15Z"/><path fill="#ffdb8d" d="M9 5h30v5H9Zm0 33h30v5H9Z"/></>,
  decor: <><rect fill="#92b79e" x="10" y="7" width="28" height="28" rx="9"/><path fill="#bad3ad" d="M7 32C-4 15 17 15 16 28h16c-1-13 20-13 9 4v6H7Z"/><path d="M11 39v4m26-4v4M24 15v4m-2-2h4"/></>,
  photo: <><path fill="#9fc2cc" d="M5 14h10l3-6h12l3 6h10v25H5Z"/><path fill="#a66a50" d="M5 20h38v12H5z"/><circle fill="#ffe5ae" cx="24" cy="26" r="11"/><circle fill="#58748d" cx="24" cy="26" r="7"/><path stroke="white" d="m21 25 2-2"/></>,
  garden: <><path fill="#88b991" d="M24 28Q6 27 5 11q16-2 19 17 1-22 18-23-1 20-18 23Z"/><path fill="#e29b77" d="M10 26h28l-5 16H15Z"/></>,
  owner: <><path fill="#ffebce" d="M6 26 8 6l11 8q5-2 11 0L40 6l2 20q3 15-18 15T6 26Z"/><path fill="#dd9560" d="M8 6l11 8-12 6m33-14-10 8 11 7"/><path d="M15 25v3m18-3v3m-13 3q2 3 4 0 2 3 4 0"/><path stroke="#f89889" d="M11 31h4m18 0h4"/></>
}
export default function Emblem({id}) {
  return <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="#67412f" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">
    {shapes[id] || shapes.owner}
  </svg>
}
