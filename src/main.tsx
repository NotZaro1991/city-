import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#070E1B] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0C162A] border border-slate-700 rounded-xl p-6 space-y-4">
            <h1 className="text-lg font-bold text-[#F5C84C]">กู้คืนแอปพลิเคชัน</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              เกิดข้อผิดพลาดที่ไม่คาดคิด ข้อมูลแมตช์ของคุณยังคงถูกบันทึกไว้อย่างปลอดภัยบนเซิร์ฟเวอร์
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2 text-xs font-bold bg-[#D4AF37] text-[#070E1B] rounded-lg hover:bg-[#E5C158]"
            >
              โหลดเจ้าสัวธุรกิจออนไลน์ใหม่
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
