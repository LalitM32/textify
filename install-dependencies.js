// Install required dependencies for subscription management
const { execSync } = require('child_process');

const dependencies = [
  'date-fns', // For date formatting
];

console.log('Installing subscription management dependencies...');

try {
  execSync(`npm install ${dependencies.join(' ')}`, { stdio: 'inherit' });
  console.log('✅ Dependencies installed successfully!');
} catch (error) {
  console.error('❌ Error installing dependencies:', error.message);
  process.exit(1);
}