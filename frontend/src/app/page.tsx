'use client';

import { useEffect, useRef, useState } from 'react';

// In-memory telemetry buffer array (remains global to survive component lifecycles)
const telemetryQueue: Array<{ event: string; timestamp: number }> = [];

export default function Home() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [currentVisibility, setCurrentVisibility] = useState<number>(100);

  const recordDistraction = (reason: string) => {
    const timestamp = Date.now();
    const logMessage = `[${new Date(timestamp).toLocaleTimeString()}] ⚠️ ${reason}`;
    setLogs((prev) => [logMessage, ...prev].slice(0, 10));
    telemetryQueue.push({ event: reason, timestamp });
  };

  const handlePlayEnforcement = () => {
    const video = videoRef.current;
    if (!video) return;

    // Use a functional state check to read the absolute latest visibility mark safely
    setCurrentVisibility((latest) => {
      if (latest < 90) {
        video.pause();
        // Run asynchronously to avoid React state dispatch collisions during event rendering
        setTimeout(() => recordDistraction(`Blocked playback attempt: Video is only ${latest}% visible.`), 0);
      } else {
        setLogs((prev) => [`[${new Date().toLocaleTimeString()}] ▶️ Video playback started smoothly`, ...prev]);
      }
      return latest;
    });
  };

  // ========================================================
  // EFFECT 1: ISOLATED 5-SECOND TELEMETRY HEARTBEAT
  // ========================================================
  useEffect(() => {
    const telemetryInterval = setInterval(() => {
      if (telemetryQueue.length === 0) return;

      const batchToSend = [...telemetryQueue];
      telemetryQueue.length = 0; // Clear the queue immediately to avoid race conditions

      const targetEndpoint = 'http://localhost:5005/api/telemetry';

      // 'keepalive: true' allows the request to outlive the page layout context if closed
      fetch(targetEndpoint, {
        method: 'POST',
        body: JSON.stringify(batchToSend),
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
      }).catch((err) => console.error('❌ Ingestion transmission error:', err));
    }, 5000);

    return () => clearInterval(telemetryInterval);
  }, []); // Empty dependency array guarantees this loop never gets destroyed or reset

  // ========================================================
  // EFFECT 2: FOCUS MONITORING AND LOW-LEVEL API TRACKING
  // ========================================================
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const observerOptions = {
      root: null,
      threshold: Array.from({ length: 101 }, (_, i) => i / 100),
    };

    const handleIntersection = (entries: IntersectionObserverEntry[]) => {
      entries.forEach((entry) => {
        const visiblePercentage = Math.round(entry.intersectionRatio * 100);
        setCurrentVisibility(visiblePercentage);

        if (entry.intersectionRatio < 0.9 && !video.paused) {
          video.pause();
          recordDistraction(`Video paused automatically: Visibility dropped to ${visiblePercentage}%`);
        }
      });
    };

    const observer = new IntersectionObserver(handleIntersection, observerOptions);
    observer.observe(video);

    const handleVisibilityChange = () => {
      if (document.hidden && !video.paused) {
        video.pause();
        recordDistraction('Video paused automatically: User tabbed away/minimized window');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []); // Runs once on mounting to establish robust listeners

  return (
    <main style={{ padding: '2rem', fontFamily: 'sans-serif', maxWidth: '800px', margin: '0 auto', color: '#222' }}>
      <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>🔒 The "Zero-Distraction" Video Engine</h1>
      
      <div style={{ padding: '0.5rem 1rem', background: currentVisibility >= 90 ? '#e6f4ea' : '#fce8e6', color: currentVisibility >= 90 ? '#137333' : '#c5221f', borderRadius: '4px', fontWeight: 'bold', display: 'inline-block', marginBottom: '1.5rem' }}>
        🎯 Current Viewport Visibility: {currentVisibility}% {currentVisibility < 90 ? '(CRITICAL: UNDER 90%)' : '(SAFE)'}
      </div>

      <div style={{ height: '25vh', background: '#f5f5f5', borderRadius: '8px', padding: '1rem', marginBottom: '2rem', border: '1px dashed #ccc' }}>
        [Viewport Top Spacer - Scroll down to test visibility threshold]
      </div>

      <div style={{ background: '#000', padding: '10px', borderRadius: '12px', display: 'inline-block' }}>
        <video
          ref={videoRef}
          src="https://vjs.zencdn.net/v/oceans.mp4"
          controls
          onPlay={handlePlayEnforcement}
          width="100%"
          style={{ maxWidth: '640px', borderRadius: '8px', display: 'block' }}
        />
      </div>

      <div style={{ height: '80vh', marginTop: '2rem', background: '#f5f5f5', borderRadius: '8px', padding: '1rem', border: '1px dashed #ccc' }}>
        [Viewport Bottom Spacer - Scroll down to completely hide the video player]
      </div>

      <div style={{ position: 'fixed', bottom: '20px', right: '20px', width: '340px', background: '#fff', border: '1px solid #ccc', borderRadius: '8px', padding: '1rem', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 100 }}>
        <h3 style={{ marginTop: 0, fontSize: '1rem', borderBottom: '1px solid #eee', paddingBottom: '0.5rem' }}>
          📊 System Activity Logs
        </h3>
        <div style={{ maxHeight: '150px', overflowY: 'auto', fontSize: '0.8rem', lineHeight: '1.4' }}>
          {logs.length === 0 ? (
            <span style={{ color: '#888' }}>Waiting for interaction changes...</span>
          ) : (
            logs.map((log, index) => <div key={index} style={{ marginBottom: '6px', borderBottom: '1px solid #fafafa' }}>{log}</div>)
          )}
        </div>
      </div>
    </main>
  );
}