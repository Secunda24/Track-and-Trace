import { useState } from 'react'
import { Shield, Eye, EyeOff, Lock, User } from 'lucide-react'
import { api } from './lib/api'

export default function Login({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin123')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await api.login(username, password)
      localStorage.setItem('token', res.access_token)
      onLogin()
    } catch (err: any) {
      setError(err.message || 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-fbi-dark flex items-center justify-center relative overflow-hidden">
      {/* Background grid pattern */}
      <div className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: `linear-gradient(rgba(88,166,255,0.3) 1px, transparent 1px),
                           linear-gradient(90deg, rgba(88,166,255,0.3) 1px, transparent 1px)`,
          backgroundSize: '50px 50px'
        }}
      />

      {/* Scan line animation */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="w-full h-1 bg-gradient-to-r from-transparent via-fbi-accent/30 to-transparent animate-scan" />
      </div>

      <div className="relative z-10 w-full max-w-md px-6">
        <div className="intel-card p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-fbi-accent/10 border border-fbi-accent/30 mb-4">
              <Shield className="w-8 h-8 text-fbi-accent" />
            </div>
            <h1 className="text-2xl font-bold text-fbi-text tracking-tight">
              TRACK & TRACE
            </h1>
            <p className="text-fbi-muted text-sm mt-1 font-mono">
              INTELLIGENCE PLATFORM v1.0
            </p>
            <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fbi-danger/10 border border-fbi-danger/30">
              <div className="w-2 h-2 rounded-full bg-fbi-danger animate-pulse" />
              <span className="text-xs text-fbi-danger font-mono uppercase">Classified Access</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-mono text-fbi-muted uppercase mb-2">
                Operator ID
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fbi-muted" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="intel-input w-full pl-10"
                  placeholder="Enter operator ID"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-fbi-muted uppercase mb-2">
                Access Code
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fbi-muted" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="intel-input w-full pl-10 pr-10"
                  placeholder="Enter access code"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-fbi-muted hover:text-fbi-text"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="px-3 py-2 rounded bg-fbi-danger/10 border border-fbi-danger/30 text-fbi-danger text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full intel-btn-primary justify-center py-3"
            >
              {loading ? (
                <span className="animate-pulse">AUTHENTICATING...</span>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  AUTHENTICATE
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-fbi-border text-center">
            <p className="text-xs text-fbi-muted font-mono">
              DEMO CREDENTIALS: admin / admin123
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
