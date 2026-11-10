import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { ensureCsrfCookie } from '@/api/baseApi'
import { makeStore } from '@/app/store'
import { routes } from '@/app/routes'
import './styles/index.scss'

const store = makeStore()
const router = createBrowserRouter(routes)

// Fetch the CSRF cookie early so the first form submit doesn't wait for it.
void ensureCsrfCookie()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </StrictMode>,
)
