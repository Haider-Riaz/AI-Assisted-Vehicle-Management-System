// runs before first paint
;(function () {
  var saved = null
  try {
    saved = localStorage.getItem('theme')
  } catch (error) {
    saved = null
  }
  var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
})()
