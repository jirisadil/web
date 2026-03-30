import Link from 'next/link'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'

export default async function HomePage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    redirect('/hr')
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 to-white">
      <header className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">
            OA
          </div>
          <span className="font-semibold text-gray-900">OnboardAI</span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/login" className="text-sm text-gray-600 hover:text-gray-900 font-medium">
            Přihlásit se
          </Link>
          <Link
            href="/register"
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            Začít zdarma
          </Link>
        </div>
      </header>

      <section className="max-w-4xl mx-auto px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 bg-indigo-100 text-indigo-700 px-4 py-1.5 rounded-full text-sm font-medium mb-8">
          AI onboarding pro české a slovenské firmy
        </div>
        <h1 className="text-5xl font-bold text-gray-900 leading-tight mb-6">
          Onboardujte nováčky
          <br />
          <span className="text-indigo-600">rychleji a chytřeji</span>
        </h1>
        <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-10 leading-relaxed">
          Nahrajte firemní dokumenty a nechte AI chatbota odpovídat na otázky vašich nových
          zaměstnanců. HR sleduje progres každého nováčka v reálném čase.
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link
            href="/register"
            className="bg-indigo-600 text-white px-8 py-3.5 rounded-xl text-base font-semibold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200"
          >
            Vyzkoušet zdarma
          </Link>
          <Link href="#jak-to-funguje" className="text-gray-600 font-medium hover:text-gray-900 transition-colors">
            Jak to funguje →
          </Link>
        </div>
      </section>

      <section id="jak-to-funguje" className="max-w-6xl mx-auto px-6 py-16">
        <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">Jak to funguje</h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              step: '01',
              title: 'Nahrajte dokumenty',
              desc: 'Interní příručky, pracovní postupy, pravidla firmy — jednoduše přetáhněte soubory (PDF, DOCX, TXT).',
            },
            {
              step: '02',
              title: 'Pozvěte nováčky',
              desc: 'HR přidá nového zaměstnance a ten dostane unikátní odkaz na email. Žádná registrace.',
            },
            {
              step: '03',
              title: 'AI se postará',
              desc: 'Nováček chatuje s AI asistentem, plní checklist a HR vidí progres v reálném čase.',
            },
          ].map((item) => (
            <div key={item.step} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8">
              <div className="text-4xl font-bold text-indigo-100 mb-4">{item.step}</div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">{item.title}</h3>
              <p className="text-gray-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-16" id="cenik">
        <h2 className="text-3xl font-bold text-gray-900 text-center mb-4">Ceník</h2>
        <p className="text-center text-gray-600 mb-12">Platba měsíčně. Zrušení kdykoliv.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { name: 'Startup', price: '1 490', limit: 'až 25 zaměstnanců', highlight: false },
            { name: 'Growth', price: '2 990', limit: 'až 100 zaměstnanců', highlight: true },
            { name: 'Scale', price: '5 990', limit: 'až 500 zaměstnanců', highlight: false },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl border p-8 ${
                plan.highlight
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-gray-200 text-gray-900'
              }`}
            >
              <h3 className="text-xl font-semibold mb-2">{plan.name}</h3>
              <div className="flex items-baseline gap-1 mb-1">
                <span className="text-4xl font-bold">{plan.price}</span>
                <span className={`text-sm ${plan.highlight ? 'text-indigo-200' : 'text-gray-500'}`}>
                  Kč/měsíc
                </span>
              </div>
              <p className={`text-sm mb-8 ${plan.highlight ? 'text-indigo-200' : 'text-gray-500'}`}>
                {plan.limit}
              </p>
              <Link
                href="/register"
                className={`block text-center py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  plan.highlight
                    ? 'bg-white text-indigo-600 hover:bg-indigo-50'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                Začít
              </Link>
            </div>
          ))}
        </div>
        <p className="text-center text-sm text-gray-500 mt-8">
          + jednorázový setup fee 5 000–15 000 Kč (závisí na velikosti firmy)
        </p>
      </section>

      <footer className="border-t border-gray-200 py-8 mt-8">
        <div className="max-w-6xl mx-auto px-6 text-center text-sm text-gray-500">
          © {new Date().getFullYear()} OnboardAI. Všechna práva vyhrazena.
        </div>
      </footer>
    </main>
  )
}
