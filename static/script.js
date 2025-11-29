import home from './components/home.js'
import login from './components/login.js'
import register from './components/register.js'
import navbar from './components/navbar.js'
import admindashboard from './components/admin_dashboard.js'
import userdashboard from './components/user_dashboard.js'
import adminmanageusers from './components/manage_users_by_admin.js'
import userReservations from './components/user_reservations.js'
import searchResults from './components/searchresults.js'
import adminSummary from './components/admin_summary.js'
import userSummary from './components/user_summary.js'
import adminReservations from './components/admin_reservations.js'
import { auth } from './auth.js'

const routes = [
    { path: '/', component: home, meta: { requiresAuth: false } },
    { path: '/login', component: login, meta: { requiresAuth: false } },
    { path: '/register', component: register, meta: { requiresAuth: false } },
    { path: '/admindashboard', component: admindashboard, meta: { requiresAuth: true, requiresRole: 'admin' } },
    { path: '/dashboard', component: userdashboard, meta: { requiresAuth: true, requiresRole: 'user' } },
    { path: '/manageusers', component: adminmanageusers, meta: { requiresAuth: true, requiresRole: 'admin' } },
    { path: '/user/reservations', component: userReservations, meta: { requiresAuth: true, requiresRole: 'user' } },
    { path: '/searchresults', component: searchResults, meta: { requiresAuth: true } },
    { path: '/admin/summary', component: adminSummary, meta: { requiresAuth: true, requiresRole: 'admin' } },
    { path: '/admin/reservations', component: adminReservations, meta: { requiresAuth: true, requiresRole: 'admin' } },
    { path: '/user/summary', component: userSummary, meta: { requiresAuth: true, requiresRole: 'user' } }
]

const router = new VueRouter({
    routes
})

// Navigation guard to protect routes
router.beforeEach((to, from, next) => {
    const requiresAuth = to.matched.some(record => record.meta.requiresAuth);
    const requiresRole = to.meta.requiresRole;

    if (requiresAuth) {
        // Check if user is authenticated
        if (!auth.isAuthenticated()) {
            // Token is missing or expired
            auth.logout();
            next('/login');
            return;
        }

        // Check role-based access
        if (requiresRole) {
            const userRoles = auth.getUserRoles();

            if (!userRoles.includes(requiresRole)) {
                // User doesn't have required role
                // Redirect based on their actual role
                if (userRoles.includes('admin')) {
                    next('/admindashboard');
                } else if (userRoles.includes('user')) {
                    next('/dashboard');
                } else {
                    auth.logout();
                    next('/login');
                }
                return;
            }
        }
    }

    // If already logged in and trying to access login/register, redirect to dashboard
    if ((to.path === '/login' || to.path === '/register') && auth.isAuthenticated()) {
        const userRoles = auth.getUserRoles();
        if (userRoles.includes('admin')) {
            next('/admindashboard');
        } else {
            next('/dashboard');
        }
        return;
    }

    next();
})

const app = new Vue({
    el: "#app",
    router,

    template: `
    <div class="container-fluid p-0">
      <nav-bar v-if="!hideNavAndFooter"></nav-bar>  
      <router-view></router-view>  
    </div>
    `,
    data: {
        section: "Frontend"
    },
    computed: {
        hideNavAndFooter() {
            return this.$route.path === '/' || this.$route.path === '/login' || this.$route.path === '/register';
        }
    },
    components: {
        "nav-bar": navbar
    }
})
