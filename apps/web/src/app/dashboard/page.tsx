export default function DashboardPage() {
  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Tableau de bord</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: 'Classes', href: '/dashboard/classes', color: 'bg-blue-500' },
          { label: 'Élèves', href: '/dashboard/students', color: 'bg-green-500' },
          { label: 'Paiements', href: '/dashboard/payments', color: 'bg-amber-500' },
        ].map((card) => (
          <a
            key={card.href}
            href={card.href}
            className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow border border-gray-100"
          >
            <div className={`w-10 h-10 ${card.color} rounded-lg mb-3`} />
            <h3 className="font-semibold text-gray-800">{card.label}</h3>
          </a>
        ))}
      </div>
    </div>
  )
}
