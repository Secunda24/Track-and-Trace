import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, FolderSearch, Network, FileText,
  Shield, Bell, Search, Menu, X, LogOut, ChevronRight,
  Activity, Radio
} from 'lucide-react'

const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/cases', label: 'Cases', icon: FolderSearch },
  { path: '/graph', label: 'Network Graph', icon: Network },
  { path: '/reports', label: 'Reports', icon: FileText },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [searchOpen, setSearchOpen] = useState(false)
  const location = useLocation()

  return (
    <div className="min-h-screen bg-fbi-dark flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-fbi-panel border-r border-fbi-border transition-all duration-300 ${
          sidebarOpen ? 'w-64' : 'w-16'
        }`}
      >
        <div className="h-16 flex items-center px-4 border-b border-fbi-border">
          <div className={`flex items-center gap-3 ${!sidebarOpen && 'justify-center w-full'}`}>
            <Shield className="w-6 h-6 text-fbi-accent flex-shrink-0" />
            {sidebarOpen && (
              <div>
                <h1 className="text-sm font-bold text-fbi-text tracking-wider">TRACK & TRACE</h1>
                <p className="text-[10px] text-fbi-muted font-mono">INTEL v1.0</p>
              </div>
            )}
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.path || location.pathname.startsWith(item.path + '/')
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-all ${
                  isActive
                    ? 'bg-fbi-accent/10 text-fbi-accent border border-fbi-accent/30'
                    : 'text-fbi-muted hover:text-fbi-text hover:bg-fbi-panel/80'
                } ${!sidebarOpen && 'justify-center'}`}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>{item.label}</span>}
              </NavLink>
            )
          })}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-fbi-border">
          <button
            onClick={() => {
              localStorage.removeItem('token')
              window.location.reload()
            }}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-fbi-muted hover:text-fbi-danger hover:bg-fbi-danger/10 transition-all w-full ${
              !sidebarOpen && 'justify-center'
            }`}
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-16'}`}>
        {/* Top Bar */}
        <header className="h-16 bg-fbi-panel border-b border-fbi-border flex items-center justify-between px-6 sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-md text-fbi-muted hover:text-fbi-text hover:bg-fbi-panel/80 transition-all"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="flex items-center gap-2 text-xs font-mono text-fbi-muted">
              <Radio className="w-3 h-3 text-fbi-success animate-pulse" />
              <span>SYSTEM OPERATIONAL</span>
              <span className="text-fbi-border">|</span>
              <span>{new Date().toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                onClick={() => setSearchOpen(!searchOpen)}
                className="p-2 rounded-md text-fbi-muted hover:text-fbi-text hover:bg-fbi-panel/80 transition-all"
              >
                <Search className="w-5 h-5" />
              </button>
              {searchOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-fbi-panel border border-fbi-border rounded-lg shadow-xl p-3 z-50">
                  <input
                    type="text"
                    placeholder="Search cases, entities, identifiers..."
                    className="intel-input w-full"
                    autoFocus
                  />
                </div>
              )}
            </div>

            <button className="relative p-2 rounded-md text-fbi-muted hover:text-fbi-text hover:bg-fbi-panel/80 transition-all">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-fbi-danger animate-pulse" />
            </button>

            <div className="flex items-center gap-2 pl-3 border-l border-fbi-border">
              <div className="w-8 h-8 rounded-full bg-fbi-accent/20 border border-fbi-accent/30 flex items-center justify-center">
                <span className="text-xs font-bold text-fbi-accent">AD</span>
              </div>
              {sidebarOpen && (
                <div className="hidden md:block">
                  <p className="text-sm font-medium text-fbi-text">Admin</p>
                  <p className="text-xs text-fbi-muted font-mono">Level 5 Clearance</p>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
