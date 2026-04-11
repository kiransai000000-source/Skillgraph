'use client'

import Link from 'next/link'

export default function LandingPage() {
  const roles = [
    {
      title: "I'm a Student",
      description: 'Showcase verified projects, build a trust score, get discovered.',
      features: ['Skill verification by faculty', 'GitHub project linking', 'Radar skill graph', 'Trust score badge'],
      role: 'student',
      featured: false,
    },
    {
      title: "I'm a Faculty",
      description: 'Verify student skills based on projects you supervised.',
      features: ['Review verification requests', 'Approve or reject with comments', 'Build reputation score', 'Full request dashboard'],
      role: 'faculty',
      featured: true,
    },
    {
      title: "I'm a Recruiter",
      description: 'Search verified student talent by skill, university, and trust score.',
      features: ['Filter by verified skills', 'Save and shortlist candidates', 'View full portfolios', 'Trust score ranking'],
      role: 'recruiter',
      featured: false,
    },
  ]

  const steps = [
    { number: 1, title: 'Build Your Portfolio', description: 'Add projects, link GitHub, list skills' },
    { number: 2, title: 'Get Faculty Verified', description: 'Request verification from professors' },
    { number: 3, title: 'Get Discovered', description: 'Recruiters find you by verified skill and trust score' },
  ]

  return (
    <main className="bg-black min-h-screen scroll-smooth">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-black border-b border-green-500/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <span className="text-green-500 font-bold text-xl">SkillGraph</span>
            <Link href="/auth/login" className="px-4 py-2 border border-green-500 text-green-500 rounded-lg hover:bg-green-500/10 hover:scale-105 transition-all duration-200">
              Login
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="min-h-screen flex flex-col items-center justify-center bg-black px-4 pt-16">
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-5xl md:text-7xl font-bold mb-2">
            <span className="text-white">Verified Skills.</span>
          </h1>
          <h1 className="text-5xl md:text-7xl font-bold mb-6">
            <span className="text-green-500">Real Proof.</span>
          </h1>
          <p className="text-gray-400 text-lg sm:text-xl mb-8 max-w-2xl mx-auto">
            Students build. Faculty verify. Recruiters hire with confidence.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Link href="/auth/signup" className="px-8 py-3 bg-green-500 text-black font-semibold rounded-lg hover:brightness-110 hover:scale-105 transition-all duration-200">
              Get Started Free
            </Link>
            <a href="#how-it-works" className="px-8 py-3 border border-green-500 text-green-500 font-semibold rounded-lg hover:bg-green-500/10 hover:scale-105 transition-all duration-200">
              See How It Works
            </a>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            {['500+ Students', '50+ Faculty Verifiers', '100+ Recruiters'].map((badge) => (
              <span key={badge} className="px-4 py-2 bg-[#111111] border border-green-500/30 text-gray-400 rounded-full text-sm">
                {badge}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-[#0d0d0d] px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-white text-center mb-16">How SkillGraph Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {steps.map((step) => (
              <div key={step.number} className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-full bg-green-500 text-black font-bold text-2xl flex items-center justify-center mb-6">
                  {step.number}
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">{step.title}</h3>
                <p className="text-gray-400">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Role Cards */}
      <section id="roles" className="py-20 bg-black px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-white text-center mb-16">Choose Your Role</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {roles.map((role) => (
              <div key={role.role} className={`bg-[#111111] border rounded-xl p-6 transition-all duration-300 hover:scale-105 ${
                role.featured
                  ? 'border-green-500 shadow-[0_0_30px_rgba(34,197,94,0.3)] hover:shadow-[0_0_40px_rgba(34,197,94,0.5)]'
                  : 'border-green-500/30 hover:border-green-500 hover:shadow-[0_0_20px_rgba(34,197,94,0.2)]'
              }`}>
                <h3 className="text-2xl font-bold text-white mb-3">{role.title}</h3>
                <p className="text-gray-400 mb-6">{role.description}</p>
                <ul className="space-y-3 mb-8">
                  {role.features.map((feature) => (
                    <li key={feature} className="flex items-center text-gray-300">
                      <span className="text-green-500 mr-2">✓</span>{feature}
                    </li>
                  ))}
                </ul>
                <Link href={`/auth/signup?role=${role.role}`} className="block w-full text-center px-6 py-3 bg-green-500 text-black font-semibold rounded-lg hover:brightness-110 hover:scale-105 transition-all duration-200">
                  Sign Up as {role.role.charAt(0).toUpperCase() + role.role.slice(1)}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 bg-black border-t border-green-500/20 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-gray-500 text-sm">SkillGraph © 2025 — Verified Skills. Real Proof.</p>
          <div className="flex gap-6">
            {['Privacy', 'Terms', 'Contact'].map((link) => (
              <a key={link} href="#" className="text-green-500 text-sm hover:brightness-110 transition-all">{link}</a>
            ))}
          </div>
        </div>
      </footer>
    </main>
  )
}