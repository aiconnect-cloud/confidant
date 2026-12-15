export const styles = `
@font-face {
  font-family: Display;
  src: url(/fonts/display.woff2) format('woff2');
  font-weight: 700;
  font-display: swap;
}
@font-face {
  font-family: Text;
  src: url(/fonts/text.woff2) format('woff2');
  font-weight: 400 600;
  font-display: swap;
}
:root {
  color-scheme: dark;
  --ink: #101827;
  --graphite: #30333d;
  --quiet: #bec7d7;
  --cyan: #23ccff;
}
* { box-sizing: border-box }
[hidden] { display: none !important }
::selection { color: var(--ink); background: #88c5de }
body {
  margin: 0;
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template: 1fr auto 1fr / minmax(0, 1fr);
  place-items: center;
  position: relative;
  padding-inline: 20px;
  background: var(--ink);
  color: white;
  font: 16px/1.5 Text, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
main { grid-row: 2; width: min(100%, 512px); margin-block: 32px }
svg { flex: none; width: 1em; height: 1em }
.lines {
  position: absolute;
  pointer-events: none;
  z-index: -1;
  left: 0;
  top: 0;
  width: calc(50% - 244px);
  height: 100%;
  color: #629bff;
  opacity: .4;
}
.outgoing { left: auto; right: 0; transform: rotate(180deg); color: #a26bff }
.lines use:last-child { display: none }
header, .brand, .expiry, button, .error { display: flex; align-items: center; gap: 8px }
header { justify-content: space-between; flex-wrap: wrap; margin-bottom: 22px }
.brand, h1 { font: 700 30px/1.22 Display, system-ui, sans-serif; letter-spacing: -.02em }
.brand { font-size: 26px }
.brand svg { font-size: 32px; color: var(--cyan) }
.expiry { color: var(--quiet); font-size: 14px; gap: 6px }
.expiry svg, .reveal svg { font-size: 18px }
time { color: white; font-weight: 500; font-variant-numeric: tabular-nums }
.urgent, .urgent time, .expired { color: #ffcd80 }
form, .result {
  background: var(--graphite);
  border-radius: 16px;
  padding: 36px;
  box-shadow: 0 16px 48px rgb(16 24 39 / 14%);
}
h1 { margin: 0; overflow-wrap: anywhere }
h1:focus { outline: none }
h1.long { font-size: clamp(18px, 4.5vw, 22px); line-height: 1.35 }
p { margin: 8px 0 0; color: var(--quiet) }
.entry { position: relative; margin-top: 24px; padding: 2px; background: #1d2432; border: 1px solid #8993a8; border-radius: 10px }
.entry:focus-within { border-color: var(--cyan); box-shadow: 0 0 0 3px #23ccff26 }
textarea {
  display: block;
  padding: 12px 14px 0;
  width: 100%;
  min-height: 90px;
  font: 16px/1.5 Text, system-ui, sans-serif;
  background: none;
  color: white;
  border: 0;
  outline: 0;
  resize: none;
  overflow-wrap: anywhere;
  caret-color: var(--cyan);
  scrollbar-color: #6c7992 transparent;
}
textarea::placeholder { color: #acb4c2; opacity: 1; -webkit-text-security: none }
.masked:not(:placeholder-shown) { -webkit-text-security: disc }
@supports not (-webkit-text-security: disc) {
  .masked:not(:placeholder-shown), .masked::selection { color: transparent; -webkit-text-fill-color: transparent; forced-color-adjust: none }
  .masked:not(:placeholder-shown) + .mask { display: block; position: absolute; top: 14px; left: 16px; pointer-events: none }
}
.mask, .hide, .retry { display: none }
button { font: inherit; background: none; border: 0; cursor: pointer; touch-action: manipulation }
button:focus-visible { outline: 3px solid var(--cyan); outline-offset: 4px }
.reveal { min-height: 44px; margin-left: auto; padding: 0 14px; border-radius: 6px; font-size: 14px; font-weight: 500; color: var(--quiet) }
.reveal:hover, .reveal:focus-visible { color: var(--cyan); outline-offset: -3px }
textarea:not(.masked) ~ button .show, .failed .send { display: none }
textarea:not(.masked) ~ button .hide, .failed .retry { display: block }
.error { color: #ffb6b6; font-size: 14px }
.error svg { order: -1; font-size: 20px }
.error span:empty, .error span:empty + svg { display: none }
.error > * { margin-top: 12px }
#submitBtn {
  background: var(--cyan);
  color: var(--ink);
  font-weight: 600;
  margin-top: 24px;
  border-radius: 10px;
  min-height: 52px;
  width: 100%;
  justify-content: center;
  gap: 10px;
  transition: background .16s ease, color .16s ease;
}
#submitBtn:hover:enabled { background: #73dfff }
#submitBtn:active:enabled { background: #1fb7e5 }
#submitBtn:disabled { background: #444e61; color: #c4cbd9; cursor: default }
#submitBtn svg { font-size: 21px }
[aria-busy=true] #submitBtn svg { display: none }
[aria-busy=true] #submitBtn::after {
  content: '';
  width: 16px;
  height: 16px;
  border: 2px solid;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg) } }
.result { text-align: center; padding: 58px 32px 64px }
.result svg { display: block; font-size: 72px; margin: 0 auto 18px; animation: arrive .34s cubic-bezier(.16,1,.3,1) }
.result .sent { color: #69e5b4 }
.result .lock, .result .warning { color: var(--cyan) }
.result p { max-width: 340px; margin: 10px auto 0; text-wrap: balance }
@keyframes arrive { from { opacity: .35; transform: translateY(6px) scale(.9) } }
@media (max-width: 850px) and (min-height: 650px), (max-width: 590px) {
  .lines { grid-row: 3 / 4; top: auto; bottom: 0; height: min(100%, 180px); width: min(80vw, 320px) }
  .outgoing { grid-row: 1 / 2; top: 0; bottom: auto }
  .lines use:first-child { display: none }
  .lines use:last-child { display: block }
}
@media (max-width: 590px) {
  body { padding-inline: 18px }
  main { margin-block: 24px }
  .brand { font-size: 22px; gap: 5px }
  .brand svg { font-size: 27px }
  .expiry { font-size: 13px; gap: 4px }
  header { margin-bottom: 18px }
  form { padding: 26px 22px }
  h1 { font-size: 25px }
  p { font-size: 15px }
  .entry, #submitBtn { margin-top: 20px }
  .result { padding: 44px 20px 48px }
}
@media (max-width: 360px) {
  body { padding-inline: 12px }
  main { margin-block: 20px }
  form { padding: 24px 16px }
  .brand { font-size: 20px }
}
@media (max-width: 590px) and (max-height: 619px) { .lines { display: none } }
@media (max-height: 570px) {
  main { margin-block: 12px }
  header { margin-bottom: 12px }
  form { padding-block: 18px }
  .result { padding: 26px 20px }
  h1 { font-size: 24px }
  p { margin-top: 4px; font-size: 15px }
  .entry { margin-top: 14px }
  textarea { min-height: 72px; height: 72px }
  #submitBtn { margin-top: 14px; min-height: 46px }
}
@media (min-width: 440px) and (max-height: 570px) {
  textarea { padding: 10px 100px 10px 12px }
  .reveal { position: absolute; top: 4px; right: 2px }
}
@media (prefers-reduced-motion: reduce) {
  *, *::after { animation: none !important; transition: none !important }
}
`;
