const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// ==========================================
// 1. CUSTOM TOKEN BUCKET CLASS
// ==========================================
class TokenBucket {
  constructor(capacity, refillRate) {
    this.capacity = capacity;       // Max tokens the bucket can hold
    this.refillRate = refillRate;   // Tokens added per second
    this.tokens = capacity;         // Start with a completely full bucket
    this.lastRefill = Date.now();   // Timestamp of the last evaluation
  }

  // Calculate token accumulation lazily based on elapsed time
  refill() {
    const now = Date.now();
    const deltaSeconds = (now - this.lastRefill) / 1000;
    
    // Smoothly top up tokens up to maximum bucket capacity
    this.tokens = Math.min(this.capacity, this.tokens + deltaSeconds * this.refillRate);
    this.lastRefill = now;
  }

  // Attempt to consume a token
  take() {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true; // Request approved
    }
    return false; // Rate limited!
  }
}

// In-memory key-value store mapping Client IPs to their respective TokenBuckets
const limiters = new Map();

// ==========================================
// 2. RATE LIMITING MIDDLEWARE
// ==========================================
function rateLimiterMiddleware(req, res, next) {
  // Grab client IP or fallback to 'global' if behind proxies
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'global';
  
  // If this IP hasn't been seen yet, create a unique bucket instance for it
  if (!limiters.has(ip)) {
    // Config: Max capacity of 5 tokens, refills at 1 token per second
    // This allows a client to burst 5 quick actions, but stabilizes to 1 request/sec
    limiters.set(ip, new TokenBucket(5, 1));
  }

  const bucket = limiters.get(ip);
  
  if (bucket.take()) {
    next(); // Pass control to the endpoint route
  } else {
    console.warn(`⚠️ Rate limit tripped by client IP: ${ip}`);
    res.status(429).json({ 
      error: 'Too many telemetry packets.', 
      retryAfterSeconds: Math.ceil(1 / bucket.refillRate)
    });
  }
}

// ==========================================
// 3. API ENDPOINTS
// ==========================================
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', message: 'Backend is communicating!' });
});

// Protect the telemetry intake route with our custom rate limiter
app.post('/api/telemetry', rateLimiterMiddleware, (req, res) => {
  const events = req.body;
  console.log(`📥 Received a batch of ${Array.isArray(events) ? events.length : 1} telemetry items:`, events);
  
  res.status(202).json({ success: true, message: 'Telemetry batched logs accepted.' });
});

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on port ${PORT}`);
});