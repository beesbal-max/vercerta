import { Routes, Route } from 'react-router-dom'
import Sidebar from '@/components/Sidebar'
import Topbar from '@/components/Topbar'

import Overview from '@/pages/Overview'
import Login from '@/pages/Login'
import Billy from '@/pages/Billy'
import Bob from '@/pages/Bob'
import Employees from '@/pages/Employees'
import Activity from '@/pages/Activity'
import RolesPermissions from '@/pages/RolesPermissions'
import SecretsIntegrations from '@/pages/SecretsIntegrations'
import Automations from '@/pages/Automations'
import Settings from '@/pages/Settings'
import SystemStatus from '@/pages/SystemStatus'
import ProtectedRoute from '@/components/ProtectedRoute'

export default function App() {
  return (
    <div className="flex h-full bg-base text-ink font-sans selection:bg-accent/30">
      <Sidebar />

      <main className="flex-1 flex flex-col overflow-hidden relative bg-grid">
        {/* Background gradient blobs */}
        <div className="absolute inset-0 -z-10 opacity-5 pointer-events-none" aria-hidden="true">
          <div className="absolute top-0 right-0 w-[600px] h-[300px] bg-accent/10 rounded-full blur-[120px]" />
          <div className="absolute bottom-0 left-0 w-[500px] h-[200px] bg-accent/5 rounded-full blur-[100px]" />
        </div>

        <Topbar />

        <div className="flex-1 overflow-y-auto p-4 md:p-6">
          <Routes>
            {/* Public */}
            <Route path="/login" element={<Login />} />

            {/* Protected dashboard modules */}
            <Route path="/" element={<ProtectedRoute requireRole="any"><Overview /></ProtectedRoute>} />
            <Route path="/billy" element={<ProtectedRoute requireRole="any"><Billy /></ProtectedRoute>} />
            <Route path="/bob" element={<ProtectedRoute requireRole="any"><Bob /></ProtectedRoute>} />
            <Route path="/employees" element={<ProtectedRoute requireRole="any"><Employees /></ProtectedRoute>} />
            <Route path="/activity" element={<ProtectedRoute requireRole="any"><Activity /></ProtectedRoute>} />
            <Route path="/roles" element={<ProtectedRoute requireRole="administrator"><RolesPermissions /></ProtectedRoute>} />
            <Route path="/secrets" element={<ProtectedRoute requireRole="administrator"><SecretsIntegrations /></ProtectedRoute>} />
            <Route path="/automations" element={<ProtectedRoute requireRole="administrator"><Automations /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute requireRole="administrator"><Settings /></ProtectedRoute>} />
            <Route path="/system" element={<ProtectedRoute requireRole="administrator"><SystemStatus /></ProtectedRoute>} />
          </Routes>
        </div>
      </main>
    </div>
  )
}
