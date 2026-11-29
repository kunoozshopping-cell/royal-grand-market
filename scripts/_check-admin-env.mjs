/** Live check: retired /admin.html must not load the desk bundle. */
const html = await fetch('https://royalgrandmarket.com/admin.html?' + Date.now(), { cache: 'no-store' }).then((r) =>
  r.text(),
)
const hasDeskScript = /src="(\/assets\/admin-[^"]+\.js)"/.test(html)
const looksGone = /not found/i.test(html) || html.trim().length < 200
console.log(
  JSON.stringify({
    hasDeskScript,
    looksGone,
    htmlBytes: html.length,
  }),
)
if (hasDeskScript) process.exit(1)
