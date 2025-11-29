export default {
  template: `
    <div class="container py-4">
      <h2 class="fw-bold mb-4">Parking Summary</h2>
      <canvas id="summaryChart" width="400" height="200"></canvas>
    </div>
  `,
  mounted() {
    this.loadSummary();
  },
  methods: {
    loadSummary() {
      fetch('/api/parking/summary', {
        headers: {
          'authentication-token': localStorage.getItem('auth_token')
        }
      })
      .then(res => res.json())
      .then(data => {
        this.renderChart(data);
      });
    },
    renderChart(data) {
      const ctx = document.getElementById('summaryChart').getContext('2d');
      new Chart(ctx, {
        type: 'bar',
        data: {
          labels: data.map(d => d.lot_name),
          datasets: [{
            label: 'Available Spots',
            data: data.map(d => d.available),
            backgroundColor: '#28a745'
          }, {
            label: 'Occupied Spots',
            data: data.map(d => d.occupied),
            backgroundColor: '#dc3545'
          }]
        },
        options: {
          responsive: true,
          scales: {
            y: {
              beginAtZero: true
            }
          }
        }
      });
    }
  }
};
