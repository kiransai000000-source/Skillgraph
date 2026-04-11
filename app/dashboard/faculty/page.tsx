'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

interface Faculty {
  id: string
  full_name: string
  email: string
  institution: string
  designation: string
  reputation_score: number
}

interface VerificationRequest {
  id: string
  project_id: string
  student_id: string
  faculty_id: string
  status: string
  message: string | null
  created_at: string
  projects: {
    id: string
    title: string
    description: string
    github_url: string | null
    students: {
      full_name: string
      university: string
    }
  }
}

interface ProjectSkill {
  id: string
  skill_id: string
  skills: { id: string; name: string }
}

interface SkillVerification {
  id: string
  project_skill_id: string
}

const navLinks = [
  {
    href: '/dashboard/faculty',
    label: 'Dashboard',
    active: true,
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    href: '/dashboard/faculty/requests',
    label: 'All Requests',
    active: false,
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
  {
    href: '/dashboard/faculty/students',
    label: 'My Students',
    active: false,
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    ),
  },
]

export default function FacultyDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [faculty, setFaculty] = useState<Faculty | null>(null)
  const [pendingRequests, setPendingRequests] = useState<VerificationRequest[]>([])
  const [allRequests, setAllRequests] = useState<VerificationRequest[]>([])
  const [totalVerified, setTotalVerified] = useState(0)
  const [userId, setUserId] = useState<string | null>(null)

  const [modalRequest, setModalRequest] = useState<VerificationRequest | null>(null)
  const [modalSkills, setModalSkills] = useState<ProjectSkill[]>([])
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const [approving, setApproving] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null)

  const showToast = (message: string, type: 'success' | 'error' | 'warning') => {
    setToast({ message, type })                                                                                                                                                                                                                                                                 
    setTimeout(() => setToast(null), 4000)
  }

  const fetchData = useCallback(async (uid: string) => {
    const [
      { data: facultyData },
      { data: pendingData },
      { data: allData },
      { data: verData },
    ] = await Promise.all([
      supabase.from('faculty').select('*').eq('id', uid).single(),
      supabase
        .from('verification_requests')
        .select('*, projects(id, title, description, github_url, students(full_name, university))')
        .eq('faculty_id', uid)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
      supabase.from('verification_requests').select('*').eq('faculty_id', uid),
      supabase.from('skill_verifications').select('id').eq('faculty_id', uid),
    ])

    if (facultyData) setFaculty(facultyData)
    if (pendingData) setPendingRequests(pendingData as VerificationRequest[])
    if (allData) setAllRequests(allData)
    if (verData) setTotalVerified(verData.length)
  }, [])

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }
      setUserId(user.id)
      await fetchData(user.id)
      setLoading(false)
    }
    init()
  }, [router, fetchData])

  const openReviewModal = async (request: VerificationRequest) => {
    setModalRequest(request)
    setComment('')
    const { data } = await supabase
      .from('project_skills')
      .select('*, skills(*)')
      .eq('project_id', request.project_id)
    if (data) {
      setModalSkills(data as ProjectSkill[])
      setSelectedSkillIds(data.map((ps: ProjectSkill) => ps.id))
    }
  }

  const handleApprove = async (request: VerificationRequest, skillIds: string[], commentText: string) => {
    if (!userId) return
    setApproving(true)
    try {
      const { data: existingVerifications } = await supabase
        .from('skill_verifications')
        .select('project_skill_id')
        .in('project_skill_id', skillIds)

      const alreadyVerified = new Set((existingVerifications || []).map((v: SkillVerification) => v.project_skill_id))
      const toInsert = skillIds.filter(id => !alreadyVerified.has(id))

      if (toInsert.length > 0) {
        await supabase.from('skill_verifications').insert(
          toInsert.map(psId => ({
            project_skill_id: psId,
            faculty_id: userId,
            verified_at: new Date().toISOString(),
            comment: commentText || null,
          }))
        )
      }

      await supabase.from('verification_requests')
        .update({ status: 'approved', updated_at: new Date().toISOString() })
        .eq('id', request.id)

      const newScore = Math.min(5.0, (faculty?.reputation_score || 4.0) + 0.1)
      await supabase.from('faculty')
        .update({ reputation_score: parseFloat(newScore.toFixed(1)) })
        .eq('id', userId)

      const { data: studentData } = await supabase
        .from('students')
        .select('trust_score')
        .eq('id', request.student_id)
        .single()
      if (studentData) {
        const newTrust = Math.min(100, (studentData.trust_score || 0) + toInsert.length * 10)
        await supabase.from('students').update({ trust_score: newTrust }).eq('id', request.student_id)
      }

      showToast('Skills verified successfully!', 'success')
      setModalRequest(null)
      setModalSkills([])
      setSelectedSkillIds([])
      setComment('')
      await fetchData(userId)
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to approve', 'error')
    } finally {
      setApproving(false)
    }
  }

  const handleQuickApprove = async (request: VerificationRequest) => {
    const { data } = await supabase
      .from('project_skills')
      .select('id')
      .eq('project_id', request.project_id)
    if (data) {
      await handleApprove(request, data.map((ps: { id: string }) => ps.id), '')
    }
  }

  const handleReject = async () => {
    if (!modalRequest || !userId || !rejectReason) return
    setApproving(true)
    try {
      await supabase.from('verification_requests')
        .update({ status: 'rejected', message: rejectReason, updated_at: new Date().toISOString() })
        .eq('id', modalRequest.id)
      showToast('Request rejected. Student will be notified.', 'warning')
      setModalRequest(null)
      setShowRejectModal(false)
      setRejectReason('')
      await fetchData(userId)
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to reject', 'error')
    } finally {
      setApproving(false)
    }
  }

  const thisMonthVerified = allRequests.filter(r => {
    const d = new Date(r.created_at)
    const now = new Date()
    return r.status === 'approved' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }).length

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime()
    const hours = Math.floor(diff / 3600000)
    if (hours < 1) return 'just now'
    if (hours < 24) return `${hours}h ago`
    return `${Math.floor(hours / 24)}d ago`
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-black text-white">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-sm ${
          toast.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' :
          toast.type === 'warning' ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400' :
          'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          <p className="text-sm font-medium">{toast.message}</p>
        </div>
      )}

      {/* Review Modal */}
      {modalRequest && !showRejectModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-white">Review Request</h2>
              <button onClick={() => setModalRequest(null)} className="text-gray-500 hover:text-white">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mb-4 p-3 bg-[#111] rounded-xl border border-[#1a1a1a]">
              <p className="text-white font-medium">{modalRequest.projects?.students?.full_name}</p>
              <p className="text-gray-500 text-xs">{modalRequest.projects?.students?.university}</p>
              <p className="text-green-400 text-sm mt-1">{modalRequest.projects?.title}</p>
              {modalRequest.projects?.github_url && (
                
                <a    href={modalRequest.projects.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-400 hover:text-blue-300 mt-1 inline-block"
                >
                    View on GitHub →
                </a>
)}
              {modalRequest.message && (
                <p className="text-xs text-gray-400 mt-2 italic">"{modalRequest.message}"</p>
              )}
            </div>

            <div className="mb-4">
              <p className="text-sm font-medium text-gray-300 mb-3">Skills to verify:</p>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {modalSkills.map((ps) => {
                  const checked = selectedSkillIds.includes(ps.id)
                  return (
                    <button
                      key={ps.id}
                      type="button"
                      onClick={() => setSelectedSkillIds(prev =>
                        prev.includes(ps.id) ? prev.filter(id => id !== ps.id) : [...prev, ps.id]
                      )}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border text-sm transition-all ${
                        checked
                          ? 'bg-green-500/10 border-green-500/30 text-green-400'
                          : 'bg-black border-[#1a1a1a] text-gray-400'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        checked ? 'bg-green-500 border-green-500' : 'border-[#333]'
                      }`}>
                        {checked && (
                          <svg className="w-3 h-3 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </span>
                      {ps.skills?.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-300 mb-2">Comment (optional)</label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="e.g. Good React implementation..."
                rows={3}
                className="w-full px-4 py-3 bg-black border border-[#1a1a1a] rounded-xl text-white placeholder-gray-600 text-sm focus:outline-none focus:border-green-500 transition-colors resize-none"
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => handleApprove(modalRequest, selectedSkillIds, comment)}
                disabled={approving || selectedSkillIds.length === 0}
                className="flex-1 py-3 bg-green-500 hover:brightness-110 disabled:opacity-50 text-black font-semibold rounded-xl transition-all text-sm"
              >
                {approving ? 'Approving...' : `Approve ${selectedSkillIds.length} Skill${selectedSkillIds.length !== 1 ? 's' : ''}`}
              </button>
              <button
                onClick={() => setShowRejectModal(true)}
                className="px-4 py-3 border border-red-500/30 text-red-400 hover:bg-red-500/10 rounded-xl transition-all text-sm"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-2xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-white mb-4">Reject Request</h2>
            <p className="text-gray-500 text-sm mb-4">Select a reason for rejection:</p>
            <div className="space-y-2 mb-6">
              {['Insufficient evidence', 'Cannot verify skills claimed', 'Project incomplete', 'Not my area of expertise', 'Other'].map((reason) => (
                <button
                  key={reason}
                  onClick={() => setRejectReason(reason)}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-all ${
                    rejectReason === reason
                      ? 'bg-red-500/10 border-red-500/30 text-red-400'
                      : 'bg-black border-[#1a1a1a] text-gray-400 hover:border-[#333]'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => { setShowRejectModal(false); setRejectReason('') }}
                className="flex-1 py-3 border border-[#1a1a1a] text-gray-400 rounded-xl text-sm hover:border-[#333]"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={!rejectReason || approving}
                className="flex-1 py-3 bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30 disabled:opacity-50 rounded-xl text-sm transition-all"
              >
                {approving ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 h-full w-60 bg-[#030303] border-r border-[#1a1a1a] z-50 flex flex-col transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-5 border-b border-[#1a1a1a]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="text-lg font-bold text-white">SkillGraph</span>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                link.active
                  ? 'bg-green-500/15 text-green-400 border border-green-500/20'
                  : 'text-gray-500 hover:bg-[#111] hover:text-gray-200'
              }`}
            >
              <span className={link.active ? 'text-green-400' : 'text-gray-600'}>{link.icon}</span>
              {link.label}
              {link.label === 'All Requests' && pendingRequests.length > 0 && (
                <span className="ml-auto text-xs bg-yellow-500/20 text-yellow-400 rounded-full px-2 py-0.5">
                  {pendingRequests.length}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-[#1a1a1a]">
          {faculty && (
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 text-sm font-bold shrink-0">
                {faculty.full_name?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{faculty.full_name}</p>
                <p className="text-xs text-gray-500 truncate">{faculty.designation}</p>
              </div>
            </div>
          )}
          <button
            onClick={async () => { await supabase.auth.signOut(); router.push('/auth/login') }}
            className="w-full flex items-center gap-2 text-xs text-gray-500 hover:text-red-400 transition-colors py-1"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 bg-black/80 backdrop-blur-md border-b border-[#1a1a1a] px-4 lg:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-gray-400 hover:text-white">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="text-lg font-semibold text-white">Faculty Dashboard</h1>
          </div>
          {pendingRequests.length > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-yellow-500/10 border border-yellow-500/20 rounded-full">
              <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
              <span className="text-xs text-yellow-400">{pendingRequests.length} pending</span>
            </div>
          )}
        </header>

        <main className="p-4 lg:p-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white">Welcome, {faculty?.full_name?.split(' ')[0]}</h2>
            <p className="text-gray-500 text-sm mt-1">{faculty?.designation} · {faculty?.institution}</p>
          </div>

          {/* Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[
              { label: 'Pending', value: pendingRequests.length, color: 'text-yellow-400' },
              { label: 'Total Verified', value: totalVerified, color: 'text-green-400' },
              { label: 'This Month', value: thisMonthVerified, color: 'text-blue-400' },
              { label: 'Reputation', value: `${faculty?.reputation_score?.toFixed(1) ?? '4.0'}/5.0`, color: 'text-amber-400' },
            ].map((card) => (
              <div key={card.label} className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-5 hover:border-green-500/15 transition-colors">
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{card.label}</p>
                <p className={`text-2xl font-bold ${card.color}`}>{card.value}</p>
              </div>
            ))}
          </div>

          {/* Pending Requests */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Pending Requests</h3>
              {pendingRequests.length > 0 && (
                <span className="text-xs bg-yellow-500/15 text-yellow-400 border border-yellow-500/25 px-2.5 py-1 rounded-full">
                  {pendingRequests.length} to review
                </span>
              )}
            </div>

            {pendingRequests.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4 rounded-2xl border border-dashed border-[#1a1a1a]">
                <span className="text-5xl">✅</span>
                <p className="text-white font-medium">All caught up!</p>
                <p className="text-gray-500 text-sm">No pending verification requests</p>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingRequests.map((request) => (
                  <div key={request.id} className="bg-[#0a0a0a] border border-[#1a1a1a] hover:border-green-500/20 rounded-2xl p-5 transition-all">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1 flex-wrap">
                          <p className="text-white font-semibold">{request.projects?.students?.full_name}</p>
                          <span className="text-xs text-gray-600">{request.projects?.students?.university}</span>
                        </div>
                        <p className="text-green-400 text-sm mb-2">{request.projects?.title}</p>
                        {request.projects?.description && (
                          <p className="text-gray-500 text-xs line-clamp-2 mb-3">{request.projects.description}</p>
                        )}
                        <div className="flex items-center gap-4 flex-wrap">
                          {request.projects?.github_url && (
                            
                              <a href={request.projects.github_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
                            >
                              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                              </svg>
                              View GitHub
                            </a>
                          )}
                          <span className="text-xs text-gray-600">{timeAgo(request.created_at)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleQuickApprove(request)}
                          className="px-4 py-2 bg-green-500 hover:brightness-110 text-black text-sm font-semibold rounded-lg transition-all"
                        >
                          Quick Approve
                        </button>
                        <button
                          onClick={() => openReviewModal(request)}
                          className="px-4 py-2 border border-green-500/30 text-green-400 hover:bg-green-500/10 text-sm font-medium rounded-lg transition-all"
                        >
                          Review
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}