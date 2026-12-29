import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'

// The page and this script must come from the same address. If a page on another address
// (such as www.noirmtd.com) loads this script through a redirect to noirmtd.com, the page's
// later imports load a second copy of the app into the same page and both copies crash.
// Move the page to the script's address instead of starting the app there.
const scriptOrigin = new URL(import.meta.url).origin

if (scriptOrigin !== window.location.origin) {
  window.location.replace(scriptOrigin + window.location.pathname + window.location.search + window.location.hash)
} else {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <App />
  )
}
