'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface VerificationRequest {
  id: string
  project_id: string
  student_id: string
  status: string
  created_at: string
  projects: {
    title: string
    github_url: string | null
    students: {
      full_name: string
      university: string
    }
  }
}

const navLinks = [
  { name: 'Dashboard', href: '/dashboard/faculty' },
  { name: 'All Requests', href: '/dashboard/faculty/requests' },
  { name: 'My Students', href: '/dashboard/faculty/students' },
]

export default function FacultyRequestsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState<VerificationRequest[]>([])
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')

  useEffect(() => {
    async function fetchData() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      const { data } = await supabase
        .from('verification_requests')
        .select('*, projects(title, github_url, students(full_name, university))')
        .eq('faculty_id', user.id)
        .order('created_at', { ascending: false })

      setRequests((data as VerificationRequest[]) || [])
      setLoading(false)
    }
    fetchData()
  }, [router])

  const filtered = filter === 'all' ? requests : requests.filter(r => r.status === filter)

  const statusStyle = (status: string) => {
    if (status === 'approved') return 'bg-green-500/10 text-green-400 border-green-500/30'
    if (status === 'rejected') return 'bg-red-500/10 text-red-400 border-red-500/30'
    return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30'
  }

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime()
    const hours = Math.floor(diff / 3600000)
    if (hours < 1) return 'just now'
    if (hours < 24) return `${hours}h ago`
    return `${Math.floor(hours / 24)}d ago`
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-black">
      <aside className="fixed left-0 top-0 flex h-full w-60 flex-col border-r border-[#222] bg-black">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-green-500">SkillGraph</h1>
        </div>
        <nav className="flex-1 px-4">
          {navLinks.map((link) => (
            <Link key={link.name} href={link.href}
              className={`mb-2 block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                link.href === '/dashboard/faculty/requests'
                  ? 'bg-green-500/10 text-green-500'
                  : 'text-gray-400 hover:bg-[#111] hover:text-white'
              }`}>
              {link.name}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="ml-60 flex-1 p-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-white">All Requests</h2>
          <p className="text-gray-400 mt-1">View and manage all verification requests</p>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                filter === f
                  ? 'bg-green-500 text-black'
                  : 'bg-[#111] border border-[#222] text-gray-400 hover:border-green-500/30'
              }`}>
              {f} {f === 'all' ? `(${requests.length})` : `(${requests.filter(r => r.status === f).length})`}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="flex h-60 items-center justify-center rounded-2xl border border-dashed border-[#222]">
            <p className="text-gray-500">No {filter === 'all' ? '' : filter} requests yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((request) => (
              <div key={request.id} className="rounded-xl bg-[#111] border border-[#222] p-5 hover:border-green-500/20 transition-all">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1 flex-wrap">
                      <p className="text-white font-semibold">{request.projects?.students?.full_name}</p>
                      <span className="text-xs text-gray-500">{request.projects?.students?.university}</span>
                    </div>
                    <p className="text-green-400 text-sm mb-2">{request.projects?.title}</p>
                    <div className="flex items-center gap-4">
                      {request.projects?.github_url && (
                        <a href={request.projects.github_url} target="_blank" rel="noopener noreferrer"
                          className="text-xs text-gray-400 hover:text-white transition-colors">
                          View GitHub →
                        </a>
                      )}
                      <span className="text-xs text-gray-600">{timeAgo(request.created_at)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium border capitalize ${statusStyle(request.status)}`}>
                      {request.status}
                    </span>
                    {request.status === 'pending' && (
                      <Link href="/dashboard/faculty"
                        className="px-4 py-2 bg-green-500 text-black text-sm font-semibold rounded-lg hover:brightness-110 transition-all">
                        Review
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}