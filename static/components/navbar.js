export default {
  template: `
    <nav class="navbar navbar-expand-lg navbar-dark shadow-sm" style="background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%);">
      <div class="container-fluid">
        <router-link to="/" class="navbar-brand fw-bold text-white d-flex align-items-center">
          ReservePark
        </router-link>

        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarContent">
          <span class="navbar-toggler-icon"></span>
        </button>

        <div class="collapse navbar-collapse" id="navbarContent">
          <ul class="navbar-nav me-auto mb-2 mb-lg-0">
            <!-- Admin navbar -->
            <li class="nav-item" v-if="isAdmin">
              <router-link to="/admindashboard" class="nav-link text-white">Dashboard</router-link>
            </li>
            <li class="nav-item" v-if="isAdmin">
              <router-link to="/manageusers" class="nav-link text-white">Manage Users</router-link>
            </li>
            <li class="nav-item" v-if="isAdmin">
              <router-link to="/admin/summary" class="nav-link text-white">Summary</router-link>
            </li>
            <li class="nav-item" v-if="isAdmin">
              <router-link to="/admin/reservations" class="nav-link text-white">Reservations</router-link>
            </li>

            <!-- User navbar -->
            <li class="nav-item" v-if="!isAdmin">
              <router-link to="/dashboard" class="nav-link text-white">Dashboard</router-link>
            </li>
            <li class="nav-item" v-if="!isAdmin">
              <router-link to="/user/reservations" class="nav-link text-white">My Reservations</router-link>
            </li>
            <li class="nav-item" v-if="!isAdmin">
              <router-link to="/user/summary" class="nav-link text-white">Summary</router-link>
            </li>

            <!-- Search dropdown -->
            <li class="nav-item dropdown">
              <a class="nav-link dropdown-toggle text-white" href="#" id="searchDropdown" role="button" data-bs-toggle="dropdown">
                Search
              </a>
              <ul class="dropdown-menu p-3" style="min-width: 300px;">
                <li class="mb-2">
                  <label for="searchType" class="form-label fw-bold">Search By</label>
                  <select class="form-select" id="searchType" v-model="searchType">
                    <option v-if="isAdmin" value="user">User</option>
                    <option value="parking_lot">Parking Lot</option>
                  </select>
                </li>
                <li class="mb-2">
                  <input type="text" class="form-control" v-model="searchQuery" :placeholder="'Enter ' + searchType.replace('_', ' ')"/>
                </li>
                <li>
                  <button class="btn btn-primary w-100" @click="searchItems">Search</button>
                </li>
              </ul>
            </li>
          </ul>

          <!-- Profile and logout -->
          <div class="d-flex align-items-center">
            <span class="navbar-brand fw-bold" style="color: #3B82F6;">
            ReservePark
          </span>
            <button v-if="isLoggedIn" class="btn btn-sm btn-light" @click="logoutUser">Logout</button>
            <router-link v-else to="/login" class="btn btn-sm btn-light">Login</router-link>
          </div>
        </div>
      </div>
    </nav>
  `,

  data() {
    return {
      isAdmin: false,
      isLoggedIn: false,
      username: '',
      searchQuery: "",
      searchType: "parking_lot"
    };
  },

  mounted() {
    this.checkLoginStatus();
    this.checkUserRole();
  },

  methods: {
    checkLoginStatus() {
      this.isLoggedIn = !!localStorage.getItem("auth_token");
      this.username = localStorage.getItem("username") || 'User';
    },

    checkUserRole() {
      fetch('/api/home', {
        headers: {
          'Content-Type': 'application/json',
          'authentication-token': localStorage.getItem('auth_token')
        }
      })
        .then(res => res.json())
        .then(data => {
          this.isAdmin = data.roles.includes("admin");
        })
        .catch(() => {
          this.isAdmin = false;
        });
    },

    searchItems() {
      if (this.searchQuery.trim() === "") return;
      this.$router.push({
        path: "/searchresults",
        query: {
          query: this.searchQuery.trim(),
          type: this.searchType
        }
      });
    },

    logoutUser() {
      // Clear all local storage
      localStorage.clear();
      this.isLoggedIn = false;
      this.isAdmin = false;

      // Navigate to login
      this.$router.push("/login");

      // Prevent back button after logout
      setTimeout(() => {
        window.history.pushState(null, "", window.location.href);
        window.addEventListener('popstate', this.preventBack);
      }, 100);
    },

    preventBack() {
      window.history.pushState(null, "", window.location.href);
    }
  },

  beforeDestroy() {
    // Clean up event listener
    window.removeEventListener('popstate', this.preventBack);
  }
};
