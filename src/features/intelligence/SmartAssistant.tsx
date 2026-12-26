import { Bot, Send, Sparkles, User } from 'lucide-react';
import { useState } from 'react';
import { SimulatedTag } from '../../components/StatusBadge';
import { querySmartAssistant } from '../../services/intelligence';
import { useAppStore } from '../../store/useAppStore';
import type { AssistantMessage } from '../../types';
import { formatClock, uid } from '../../utils/format';

const SUGGESTED_PROMPTS = [
  'Where is my bus?',
  'When will my bus arrive?',
  'Are seats available?',
  'Is my bus delayed?',
  'Is there an alternative bus?',
  'Which routes are overcrowded?',
  'Show my route',
  'నా బస్సు ఎక్కడ ఉంది?',
];

export function SmartAssistant() {
  const activeStudentId = useAppStore((s) => s.activeStudentId);
  const students = useAppStore((s) => s.students);
  const buses = useAppStore((s) => s.buses);
  const routes = useAppStore((s) => s.routes);
  const simulation = useAppStore((s) => s.simulation);

  const student = students.find((x) => x.id === activeStudentId) ?? students[0];
  const assignedBus = buses.find((b) => b.id === student.assignedBusId) ?? buses[0];
  const assignedRoute = routes.find((r) => r.id === assignedBus.routeId) ?? routes[0];

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome-msg',
      sender: 'assistant',
      text: `Hi ${student.name.split(' ')[0]}! I'm CampusConnect's local rule-based transport assistant (English & basic Telugu). Ask me about your bus location, ETA, open seats, delays, or alternative buses.`,
      meta: 'Local Rule-Based Demo',
      timestamp: formatClock(new Date()),
    },
  ]);

  const ask = (prompt: string) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const reply = querySmartAssistant(trimmed, {
      student,
      assignedBus,
      assignedRoute,
      buses,
      routes,
      trafficMultiplier: simulation.trafficMultiplier,
      peakHourBoost: simulation.peakHourBoost,
    });
    const nowLabel = formatClock(new Date());
    setMessages((prev) => [
      ...prev,
      { id: uid('u'), sender: 'user', text: trimmed, timestamp: nowLabel },
      { id: uid('a'), sender: 'assistant', text: reply.text, meta: reply.meta, timestamp: nowLabel },
    ]);
    setInput('');
  };

  return (
    <div className="card flex flex-col h-[540px] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-navy-700 px-4 py-3 bg-slate-50/70 dark:bg-navy-800/40">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-sky-400 dark:bg-sky-500/20">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-navy-900 dark:text-white">Smart Transport Assistant</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              English & basic Telugu • Zero external AI API
            </p>
          </div>
        </div>
        <SimulatedTag label="Rule-Based Demo" />
      </div>

      {/* Chat log */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.sender === 'assistant' && (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300 mt-0.5">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
            )}
            <div
              className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-line leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-navy-900 text-white dark:bg-sky-600'
                  : 'bg-slate-100 text-slate-800 dark:bg-navy-800 dark:text-slate-100'
              }`}
            >
              <p>{msg.text}</p>
              <div
                className={`mt-1 flex items-center gap-2 text-[10px] ${
                  msg.sender === 'user' ? 'text-sky-200' : 'text-slate-400'
                }`}
              >
                <span>{msg.timestamp}</span>
                {msg.meta && <span>• {msg.meta}</span>}
              </div>
            </div>
            {msg.sender === 'user' && (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700 dark:bg-navy-700 dark:text-slate-200 mt-0.5">
                <User className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Suggested prompts */}
      <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2 border-t border-slate-100 dark:border-navy-800">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => ask(prompt)}
            className="shrink-0 rounded-full border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950 px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-sky-400 hover:text-sky-600 dark:hover:text-sky-300 transition"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="flex items-center gap-2 border-t border-slate-200 dark:border-navy-700 p-3 bg-white dark:bg-navy-900"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about bus location, ETA, seats, delay, or Telugu query..."
          className="input-field flex-1"
        />
        <button type="submit" className="btn-primary px-4">
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
