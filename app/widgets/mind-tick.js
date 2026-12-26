// A worker that ticks once a second. Browsers slow down timers in hidden tabs, but not here,
// so the focus timer still ends on time while you work in another window.
let timer = null;
onmessage = ({ data }) => { clearInterval(timer); timer = data ? setInterval(() => postMessage(0), 1000) : null; };
