module.exports = {
  apps: [{
    name: 'wx-approval-server',
    script: './src/app.js',
    instances: 2,
    exec_mode: 'cluster',
    port: 3000,
    env: {
      NODE_ENV: 'production',
      PORT: 3000,
    },
    env_development: {
      NODE_ENV: 'development',
      PORT: 3000,
    },
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    error_file: '/var/log/wx-approval/error.log',
    out_file: '/var/log/wx-approval/out.log',
    merge_logs: true,
    max_memory_restart: '500M',
    autorestart: true,
    watch: false,
    max_restarts: 10,
    restart_delay: 4000,
  }],
}
