/**
 * Illustration banner for a service card: a large icon on a soft gradient
 * that matches the category. No external images needed.
 */
const ICONS = {
  'AC Repair': '❄️', Electrician: '⚡', Plumber: '🔧', 'Deep Cleaning': '🧽', Carpenter: '🪚', 'Pest Control': '🐜',
  'GP Consultation': '🩺', 'Lab Test at Home': '🧪', 'Physiotherapy Session': '🦵', 'Dental Check-up': '🦷',
  'Electricity Bill': '💡', 'Mobile Top-up': '📱', 'Internet Bill': '📶', 'Gas Bill': '🔥',
  'Home Tutor (Math)': '➗', 'Quran Tutor': '📖', 'Coding Class': '💻',
};

const GRADIENTS = {
  'Home Services': 'from-[#e6ddd0] to-[#cfc3b2]',
  Health: 'from-[#dbe7e1] to-[#b9d1c5]',
  'Bills & Top-ups': 'from-[#e4e4ea] to-[#c7c8d4]',
  Education: 'from-[#ebe1e1] to-[#d6c2c2]',
};

export default function ServiceArt({ service, className = 'h-36' }) {
  return (
    <div className={`relative flex items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${GRADIENTS[service.category] || 'from-card to-line'} ${className}`}>
      {/* soft light circle behind the icon */}
      <span className="absolute h-28 w-28 rounded-full bg-white/40 blur-xl" />
      <span className="relative text-6xl drop-shadow-sm transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-110" aria-hidden>
        {ICONS[service.name] || '🛠️'}
      </span>
    </div>
  );
}
