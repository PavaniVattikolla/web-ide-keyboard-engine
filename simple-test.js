const http = require('http');

async function makeRequest(path = '/index.html', port = 3000) {
  return new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${port}${path}`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, data });
      });
    }).on('error', reject);
  });
}

(async () => {
  try {
    console.log('Testing application...');
    
    // Try port 3000 first, then 3001
    let result;
    try {
      result = await makeRequest('/', 3000);
      console.log('Port 3000 responded with', result.statusCode);
      if (result.statusCode !== 200) {
        throw new Error('non-200');
      }
    } catch (e) {
      console.log('Port 3000 not available or returned non-200, trying 3001...');
      result = await makeRequest('/', 3001);
    }
    
    if (result.statusCode === 200) {
      console.log('✓ Server is running');
      
      // Check for required elements in HTML
      const hasEditorContainer = result.data.includes('data-test-id="editor-container"');
      const hasEditorInput = result.data.includes('data-test-id="editor-input"');
      const hasDashboard = result.data.includes('data-test-id="event-dashboard"');
      const hasEventLog = result.data.includes('data-test-id="event-log-list"');
      
      console.log('✓ Editor container:', hasEditorContainer ? 'found' : 'MISSING');
      console.log('✓ Editor input:', hasEditorInput ? 'found' : 'MISSING');
      console.log('✓ Event dashboard:', hasDashboard ? 'found' : 'MISSING');
      console.log('✓ Event log list:', hasEventLog ? 'found' : 'MISSING');
      
      if (hasEditorContainer && hasEditorInput && hasDashboard && hasEventLog) {
        console.log('\n✓ All required elements are present!');
        process.exit(0);
      } else {
        console.log('\n✗ Some required elements are missing!');
        process.exit(1);
      }
    } else {
      console.log('✗ Server returned status:', result.statusCode);
      process.exit(1);
    }
  } catch (err) {
    console.log('✗ Error:', err.message);
    process.exit(1);
  }
})();
