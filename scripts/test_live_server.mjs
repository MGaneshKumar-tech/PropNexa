async function testUrls() {
  const urls = [
    '/',
    '/explore',
    '/how-it-works',
    '/login',
    '/register',
    '/verification-process',
    '/faq',
    '/privacy',
    '/terms'
  ];

  console.log('Testing public UI endpoints on http://localhost:3000...');
  for (const url of urls) {
    const start = Date.now();
    try {
      const res = await fetch('http://localhost:3000' + url);
      const html = await res.text();
      const elapsed = Date.now() - start;
      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      const title = titleMatch ? titleMatch[1] : 'No title tag';
      console.log(`HTTP ${res.status} (${elapsed}ms) - ${url} : ${title}`);
    } catch (e) {
      console.log(`ERROR ${url} -> ${e.message}`);
    }
  }

  // Also test API routes
  console.log('\nTesting API routes...');
  const apis = [
    { url: '/api/properties', method: 'GET' },
    { url: '/api/similarity?property_id=00000000-0000-0000-0000-000000000000', method: 'GET' },
    { 
      url: '/api/recommendations',
      method: 'POST',
      body: JSON.stringify({
        transaction_type: 'rent',
        category: 'residential',
        city: 'Chennai',
        max_budget: 50000
      })
    },
    {
      url: '/api/ml/application-suitability',
      method: 'POST',
      body: JSON.stringify({
        monthly_income: 100000,
        proposed_price: 30000
      })
    }
  ];

  for (const api of apis) {
    const start = Date.now();
    try {
      const res = await fetch('http://localhost:3000' + api.url, {
        method: api.method,
        headers: api.body ? { 'Content-Type': 'application/json' } : undefined,
        body: api.body
      });
      const data = await res.json();
      const elapsed = Date.now() - start;
      console.log(`HTTP ${res.status} (${elapsed}ms) - ${api.method} ${api.url} -> ${JSON.stringify(data).slice(0, 100)}...`);
    } catch (e) {
      console.log(`ERROR ${api.method} ${api.url} -> ${e.message}`);
    }
  }
}

testUrls();

