import { Moon, Sun } from 'lucide-react';

// The click is handled by the small script in Base.astro, so this needs no hydration.
export default function ThemeToggle() {
  return (
    <button type="button" className="round theme-toggle" aria-label="Switch between light and dark mode" title="Light / dark">
      <Moon className="moon" size={18} />
      <Sun className="sun" size={18} />
    </button>
  );
}
