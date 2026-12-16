import { useUi } from '../store/uiStore';
import { useSettings } from '../store/settings';
import { playCue, SOUND_STYLES, vibrate } from '../lib/sound';
import { useWelcome } from './Welcome';
import BackupSection from './BackupSection';
import Modal from './Modal';

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between py-2 text-left">
      <span>{label}</span>
      <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${on ? 'bg-emerald-600' : 'bg-stone-300 dark:bg-stone-600'}`}>
        <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

export default function SettingsDialog() {
  const { settingsOpen, setSettingsOpen, setAboutOpen, theme, setTheme } = useUi();
  const { sound, vibration, soundStyle } = useSettings();
  if (!settingsOpen) return null;
  const close = () => setSettingsOpen(false);
  const link = 'w-full rounded-lg bg-stone-100 px-3 py-2.5 text-left font-medium hover:bg-stone-200 dark:bg-stone-900 dark:hover:bg-stone-700';
  return (
    <Modal title="⚙️ Ajustes" onClose={close}>
      <div className="space-y-5">
        <section>
          <h3 className="font-semibold">Durante o jogo</h3>
          <Toggle
            label="Sons"
            on={sound}
            onChange={(v) => {
              useSettings.setState({ sound: v });
              if (v) playCue('lance', soundStyle);
            }}
          />
          {sound && (
            <div className="pb-2">
              <p className="mb-1.5 text-xs text-stone-500 dark:text-stone-400">Som das peças (toque para ouvir um lance e uma captura)</p>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Som das peças">
                {SOUND_STYLES.map((s) => (
                  <button
                    key={s.id}
                    role="radio"
                    aria-checked={soundStyle === s.id}
                    onClick={() => {
                      useSettings.setState({ soundStyle: s.id });
                      playCue('lance', s.id);
                      setTimeout(() => playCue('captura', s.id), 450);
                    }}
                    className={`rounded-lg border-2 py-2 text-sm font-medium ${soundStyle === s.id ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' : 'border-stone-200 dark:border-stone-700'}`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Toggle
            label="Vibração (celulares Android)"
            on={vibration}
            onChange={(v) => {
              useSettings.setState({ vibration: v });
              if (v) vibrate('captura');
            }}
          />
          <Toggle label="Tema escuro" on={theme === 'escuro'} onChange={(v) => setTheme(v ? 'escuro' : 'claro')} />
        </section>
        <BackupSection />
        <section className="space-y-2">
          <button
            className={link}
            onClick={() => {
              close();
              useWelcome.setState({ open: true });
            }}
          >
            👋 Ver a apresentação do app
          </button>
          <button
            className={link}
            onClick={() => {
              close();
              setAboutOpen(true);
            }}
          >
            ℹ️ Sobre, instalar e licenças
          </button>
        </section>
      </div>
    </Modal>
  );
}
