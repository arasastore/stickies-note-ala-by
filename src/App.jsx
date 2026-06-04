import { useEffect, useState, useRef, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import debounce from 'lodash.debounce';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

function App() {
  const [content, setContent] = useState('');
  const textAreaRef = useRef(null);
  
  // 1. TAMBAHAN BARU: Referensi untuk gembok ngetik
  const isTyping = useRef(false); 
  const typingTimeout = useRef(null); 
  
  const urlParams = new URLSearchParams(window.location.search);
  const roomId = urlParams.get('room') || 'utama';

  useEffect(() => {
    fetchInitialData();

    const channel = supabase
      .channel('public:notes')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notes', filter: `room_id=eq.${roomId}` },
        (payload) => {
          
          // 2. TAMBAHAN BARU: Kalau kita lagi aktif ngetik, TOLAK update dari Supabase
          if (isTyping.current) return;

          const textarea = textAreaRef.current;
          const cursorPos = textarea ? textarea.selectionStart : 0;
          
          setContent(payload.new.content);
          
          setTimeout(() => {
            if (textarea) textarea.setSelectionRange(cursorPos, cursorPos);
          }, 0);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  const fetchInitialData = async () => {
    let { data } = await supabase.from('notes').select('content').eq('room_id', roomId).single();
    if (!data) {
      await supabase.from('notes').insert([{ room_id: roomId, content: '' }]);
    } else {
      setContent(data.content);
    }
  };

  const saveToDB = useCallback(
    debounce(async (text) => {
      await supabase.from('notes').update({ content: text, updated_at: new Date() }).eq('room_id', roomId);
    }, 500),
    [roomId]
  );

  const handleChange = (e) => {
    const newText = e.target.value;
    setContent(newText);
    saveToDB(newText);

    // 3. TAMBAHAN BARU: Kunci gembok saat ngetik
    isTyping.current = true;
    
    // Hapus timer lama kalau tombol dipencet lagi sebelum 1 detik
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    
    // Buka gembok kembali kalau sudah diam tidak ngetik selama 1 detik (1000ms)
    typingTimeout.current = setTimeout(() => {
      isTyping.current = false;
    }, 1000);
  };

  return (
    <div style={{ backgroundColor: '#FFD6EE', height: '100vh', padding: '10px', boxSizing: 'border-box' }}>
      <textarea
        ref={textAreaRef}
        value={content}
        onChange={handleChange}
        placeholder="Ketik catatan di sini..."
        style={{
          width: '100%', height: '100%', border: 'none', backgroundColor: 'transparent',
          fontFamily: 'Segoe UI, sans-serif', fontSize: '16px', resize: 'none', outline: 'none'
        }}
      />
    </div>
  );
}

export default App;