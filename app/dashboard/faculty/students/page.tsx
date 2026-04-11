'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface Student {
  id: string
  full_name: string
  university: string
  trust_score: number
  grad_year: number | null
  email: string
}

interface Project {
  id: string
  title: string
  description: string
  github_url: string | null
  student_id: string
  skills: { id: string; name: string }[]
  verification_status: 'verified' | 'pending' | 'not_requested'
}

const navLinks = [
  { name: 'Dashboard', href: '/dashboard/faculty' },
  { name: 'All Requests', href: '/dashboard/faculty/requests' },
  { name: 'My Students', href: '/dashboard/faculty/students' },
]

export default function FacultyStudentsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [students, setStudents] = useState<Student[]>([])
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null)
  const [studentProjects, setStudentProjects] = useState<Project[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [facultyId, setFacultyId] = useState<string | null>(null)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [requestingId, setRequestingId] = useState<string | null>(null)

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    async function fetchData() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }
      setFacultyId(user.id)

      // Get all students who have sent verification requests to this faculty
      const { data: requests } = await supabase
        .from('verification_requests')
        .select('student_id, students(*)')
        .eq('faculty_id', user.id)

      // Deduplicate students
      const seen = new Set<string>()
      const uniqueStudents: Student[] = []
      requests?.forEach((r: any) => {
        if (!seen.has(r.student_id)) {
          seen.add(r.student_id)
          if (r.students) uniqueStudents.push(r.students)
        }
      })

      setStudents(uniqueStudents)
      setLoading(false)
    }
    fetchData()
  }, [router])

  const loadStudentProjects = async (student: Student) => {
    setSelectedStudent(student)
    setProjectsLoading(true)

    const { data: projectsData } = await supabase
      .from('projects')
      .select('*')
      .eq('student_id', student.id)

    if (!projectsData) { setProjectsLoading(false); return }

    const projectIds = projectsData.map((p: any) => p.id)

    const { data: psData } = await supabase
      .from('project_skills')
      .select('*, skills(*)')
      .in('project_id', projectIds)

    const { data: vrData } = await supabase
      .from('verification_requests')
      .select('project_id, status')
      .eq('student_id', student.id)
      .eq('faculty_id', facultyId!)

    const { data: svData } = await supabase
      .from('skill_verifications')
      .select('project_skill_id')

    const verifiedPsIds = new Set((svData || []).map((v: any) => v.project_skill_id))
    const vrMap: Record<string, string> = {}
    vrData?.forEach((vr: any) => { vrMap[vr.project_id] = vr.status })

    const enriched: Project[] = projectsData.map((p: any) => {
      const pSkills = (psData || [])
        .filter((ps: any) => ps.project_id === p.id)
        .map((ps: any) => ps.skills)

      const hasVerified = (psData || [])
        .filter((ps: any) => ps.project_id === p.id)
        .some((ps: any) => verifiedPsIds.has(ps.id))

      let verification_status: 'verified' | 'pending' | 'not_requested' = 'not_requested'
      if (hasVerified) verification_status = 'verified'
      else if (vrMap[p.id] === 'pending') verification_status = 'pending'

      return { ...p, skills: pSkills, verification_status }
    })

    setStudentProjects(enriched)
    setProjectsLoading(false)
  }

  const handleRequestVerification = async (project: Project) => {
    if (!facultyId || !selectedStudent) return
    setRequestingId(project.id)

    // Check if request already exists
    const { data: existing } = await supabase
      .from('verification_requests')
      .select('id')
      .eq('faculty_id', facultyId)
      .eq('project_id', project.id)
      .single()

    if (existing) {
      showToast('Verification request already exists for this project', 'error')
      setRequestingId(null)
      return
    }

    const { error } = await supabase.from('verification_requests').insert({
      faculty_id: facultyId,
      student_id: selectedStudent.id,
      project_id: project.id,
      status: 'pending',
    })

    if (error) showToast(error.message, 'error')
    else {
      showToast('Verification request created! Review it in your dashboard.', 'success')
      await loadStudentProjects(selectedStudent)
    }
    setRequestingId(null)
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
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl border text-sm font-medium ${
          toast.type === 'success'
            ? 'bg-green-500/10 border-green-500/30 text-green-400'
            : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {toast.message}
        </div>
      )}

      {/* Sidebar */}
      <aside className="fixed left-0 top-0 flex h-full w-60 flex-col border-r border-[#222] bg-black">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-green-500">SkillGraph</h1>
        </div>
        <nav className="flex-1 px-4">
          {navLinks.map((link) => (
            <Link key={link.name} href={link.href}
              className={`mb-2 block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                link.href === '/dashboard/faculty/students'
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
          <h2 className="text-3xl font-bold text-white">My Students</h2>
          <p className="text-gray-400 mt-1">Students who have requested verification from you</p>
        </div>

        {students.length === 0 ? (
          <div className="flex h-60 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#222]">
            <p className="text-gray-500">No students yet.</p>
            <p className="text-gray-600 text-sm text-center max-w-sm">
              Students will appear here once they send you a verification request from their project page.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Student List */}
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-gray-400 uppercase tracking-wider mb-4">
                {students.length} Student{students.length !== 1 ? 's' : ''}
              </h3>
              {students.map((student) => (
                <button key={student.id} onClick={() => loadStudentProjects(student)}
                  className={`w-full text-left rounded-xl border p-4 transition-all ${
                    selectedStudent?.id === student.id
                      ? 'bg-green-500/10 border-green-500/30'
                      : 'bg-[#111] border-[#222] hover:border-green-500/20'
                  }`}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 font-bold text-sm shrink-0">
                      {student.full_name?.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-medium text-sm truncate">{student.full_name}</p>
                      <p className="text-gray-500 text-xs truncate">{student.university}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-green-400 font-bold text-sm">{student.trust_score}</p>
                      <p className="text-gray-600 text-xs">score</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Student Projects */}
            <div className="lg:col-span-2">
              {!selectedStudent ? (
                <div className="flex h-60 items-center justify-center rounded-2xl border border-dashed border-[#222]">
                  <p className="text-gray-500">Select a student to view their projects</p>
                </div>
              ) : projectsLoading ? (
                <div className="flex h-60 items-center justify-center">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 font-bold">
                      {selectedStudent.full_name?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-white font-semibold">{selectedStudent.full_name}</p>
                      <p className="text-gray-500 text-sm">{selectedStudent.university} · Trust Score: <span className="text-green-400">{selectedStudent.trust_score}</span></p>
                    </div>
                  </div>

                  {studentProjects.length === 0 ? (
                    <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-[#222]">
                      <p className="text-gray-500">No projects added yet.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {studentProjects.map((project) => (
                        <div key={project.id} className="rounded-xl bg-[#111] border border-[#222] p-5 hover:border-green-500/20 transition-all">
                          <div className="flex items-start justify-between gap-4 flex-wrap">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-3 mb-2 flex-wrap">
                                <h4 className="text-white font-semibold">{project.title}</h4>
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
                                  project.verification_status === 'verified'
                                    ? 'bg-green-500/10 text-green-400 border-green-500/30'
                                    : project.verification_status === 'pending'
                                    ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30'
                                    : 'bg-gray-500/10 text-gray-400 border-gray-500/30'
                                }`}>
                                  {project.verification_status === 'verified' ? '✓ Verified' :
                                   project.verification_status === 'pending' ? '⏳ Pending Review' :
                                   'Not Requested'}
                                </span>
                              </div>
                              <p className="text-gray-400 text-sm mb-3 line-clamp-2">{project.description}</p>
                              {project.github_url && (
                                <a href={project.github_url} target="_blank" rel="noopener noreferrer"
                                  className="text-xs text-green-400 hover:underline mb-3 inline-block">
                                  View on GitHub →
                                </a>
                              )}
                              <div className="flex flex-wrap gap-1.5">
                                {project.skills.map((skill) => (
                                  <span key={skill.id} className="px-2 py-0.5 bg-[#1a1a1a] border border-[#222] text-gray-400 text-xs rounded-full">
                                    {skill.name}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <div className="shrink-0">
                              {project.verification_status === 'not_requested' && (
                                <button
                                  onClick={() => handleRequestVerification(project)}
                                  disabled={requestingId === project.id}
                                  className="px-4 py-2 bg-green-500 text-black text-sm font-semibold rounded-lg hover:brightness-110 transition-all disabled:opacity-50">
                                  {requestingId === project.id ? 'Creating...' : 'Create Request'}
                                </button>
                              )}
                              {project.verification_status === 'pending' && (
                                <Link href="/dashboard/faculty"
                                  className="px-4 py-2 border border-yellow-500/30 text-yellow-400 text-sm font-medium rounded-lg hover:bg-yellow-500/10 transition-all">
                                  Review Now
                                </Link>
                              )}
                              {project.verification_status === 'verified' && (
                                <span className="px-4 py-2 border border-green-500/30 text-green-400 text-sm font-medium rounded-lg">
                                  ✓ Done
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}