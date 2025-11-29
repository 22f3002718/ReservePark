export default {
  template: `
    <div class="container py-4">
      <h2 class="fw-bold mb-4">Search Results</h2>
      <div v-if="results">
        <div v-if="results.users && results.users.length" class="mb-4">
          <h4>Users</h4>
          <div class="list-group">
            <div v-for="user in results.users" :key="user.id" class="list-group-item">
              <h5>{{ user.username }}</h5>
              <p class="mb-0 text-muted">{{ user.email }}</p>
            </div>
          </div>
        </div>
        <div v-if="results.parking_lots && results.parking_lots.length">
          <h4>Parking Lots</h4>
          <div class="list-group">
            <div v-for="lot in results.parking_lots" :key="lot.id" class="list-group-item">
              <h5>{{ lot.prime_location_name }}</h5>
              <p class="mb-0 text-muted">{{ lot.address }} - ₹{{ lot.price_per_hour }}/hour</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  data() {
    return {
      results: null
    };
  },
  mounted() {
    const query = this.$route.query.query;
    if (query) {
      this.search(query);
    }
  },
  methods: {
    search(query) {
      fetch(`/api/search?query=${encodeURIComponent(query)}`, {
        headers: {
          'authentication-token': localStorage.getItem('auth_token')
        }
      })
      .then(res => res.json())
      .then(data => {
        this.results = data;
      });
    }
  }
};
