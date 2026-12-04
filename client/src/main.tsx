import React from 'react'
import ReactDOM from 'react-dom/client'
import Storefront from './components/client-area/Storefront'
import AdminDashboard from './components/dashboard/AdminDashboard'
import './style/index.css'
import './style/dashboard.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {window.location.pathname === '/admin' ? <AdminDashboard /> : <Storefront />}
  </React.StrictMode>,
)
