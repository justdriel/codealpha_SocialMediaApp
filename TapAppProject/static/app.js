// static/app.js - Final Integrated Version

// --- Configuration & Utility ---
const API_BASE_URL = 'http://127.0.0.1:8000/api'; 
const POST_FEED = document.querySelector('.post-feed');
const SUGGESTIONS_LIST = document.getElementById('suggestions-list');

// 🔑 CSRF Token Function
function getCsrfToken() {
    const csrfElement = document.querySelector('[name=csrfmiddlewaretoken]');
    return csrfElement ? csrfElement.value : null;
}

// --- API Fetch Utility ---
async function apiFetch(endpoint, method = 'GET', body = null) {
    const headers = {
        'Content-Type': 'application/json',
    };

    const config = {
        method: method,
        headers: headers,
        credentials: 'include',
    };

    // 🔑 Inject CSRF token for all non-GET requests
    if (method !== 'GET') {
        const csrfToken = getCsrfToken();
        if (csrfToken) {
            headers['X-CSRFToken'] = csrfToken;
        } else {
            alert("CSRF token missing. Cannot perform action.");
            throw new Error("CSRF token missing.");
        }
    }

    if (body) {
        config.body = JSON.stringify(body);
    }
    
    const response = await fetch(`${API_BASE_URL}/${endpoint}`, config);
    
    if (response.ok) {
        if (response.status === 204) return null;
        return response.json();
    } else {
        const errorData = await response.json();
        console.error('API Error:', errorData);
        alert(`Action failed: ${errorData.detail || 'An unknown error occurred.'} (Status: ${response.status})`);
        throw new Error(errorData.detail || `API Request failed with status ${response.status}`);
    }
}

// --- Dynamic HTML Generation ---

const createCommentHTML = (comment) => `
    <div class="comment">
        <span class="comment-user">${comment.user.username}:</span> ${comment.text}
    </div>
`;

const createPostCardHTML = (post) => {
    const isLikedClass = post.is_liked ? 'liked' : '';
    const heartIconClass = post.is_liked ? 'fas' : 'far';
    const followText = post.is_followed ? 'Following' : 'Follow';
    const followClass = post.is_followed ? 'following' : '';
    
    // Simple replacement for #hashtags
    const formattedContent = post.content.replace(/#(\w+)/g, '<span class="hash-tag">#$1</span>');
    const commentsHTML = post.comments.map(createCommentHTML).join('');

    return `
        <div class="post-card" data-post-id="${post.id}">
            <div class="post-header">
                <div class="user-info">
                    <div class="profile-pic small">
                        <img src="${post.author.profile_picture || '/static/images/default-profile.jpg'}" alt="User" />
                    </div>
                    <p class="username">${post.author.username}</p>
                </div>
                <button class="follow-btn ${followClass}" data-user-id="${post.author.id}" data-following="${post.is_followed}" ${window.currentUser && window.currentUser.id === post.author.id ? 'style="display:none;"' : ''}>
                    ${followText}
                </button>
            </div>
            <p class="post-text">${formattedContent}</p>
            <div class="post-actions">
                <button class="action-btn like-btn ${isLikedClass}" data-post-id="${post.id}">
                    <i class="${heartIconClass} fa-heart"></i>
                    <span class="like-count">${post.like_count.toLocaleString()}</span>
                </button>
                <button class="action-btn comment-toggle">
                    <i class="far fa-comment"></i>
                    <span class="comment-count">${post.comments.length}</span> 
                </button>
            </div>
            <div class="comments-section" style="display: none;">
                <div class="comment-input">
                    <input type="text" placeholder="Write a comment..." />
                    <button class="btn btn-secondary create-comment-btn" data-post-id="${post.id}">Send</button>
                </div>
                ${commentsHTML}
            </div>
        </div>
    `;
};

const createSuggestionItemHTML = (user) => {
    const followText = user.is_followed ? 'Following' : 'Follow';
    const followClass = user.is_followed ? 'following' : '';
    
    // Ensure we don't suggest the current user
    if (window.currentUser && window.currentUser.id === user.id) return '';

    return `
        <div class="suggestion-item">
            <div class="user-info">
                <div class="profile-pic small">
                    <img src="${user.profile_picture || '/static/images/default-profile.jpg'}" alt="User" />
                </div>
                <p>${user.username}</p>
            </div>
            <button class="follow-btn ${followClass}" data-user-id="${user.id}" data-following="${user.is_followed}">
                ${followText}
            </button>
        </div>
    `;
};


// --- Interaction Handlers ---

const handleLike = async (e) => {
    const likeBtn = e.currentTarget;
    const postId = likeBtn.dataset.postId;
    
    try {
        const response = await apiFetch(`posts/${postId}/toggle_like/`, 'POST');
        
        const likeIcon = likeBtn.querySelector('i');
        const likeCountSpan = likeBtn.querySelector('.like-count');

        // Update UI based on API response
        if (response.is_liked) {
            likeBtn.classList.add('liked');
            likeIcon.classList.remove('far');
            likeIcon.classList.add('fas');
        } else {
            likeBtn.classList.remove('liked');
            likeIcon.classList.remove('fas');
            likeIcon.classList.add('far');
        }
        likeCountSpan.textContent = response.like_count.toLocaleString();
    } catch (error) { /* Error handled in apiFetch */ }
};

const handleFollow = async (e) => {
    const followBtn = e.currentTarget;
    const userId = followBtn.dataset.userId;

    try {
        const response = await apiFetch(`users/${userId}/toggle_follow/`, 'POST');
        
        // Find ALL follow buttons related to this user ID (posts, suggestions)
        document.querySelectorAll(`.follow-btn[data-user-id="${userId}"]`).forEach(btn => {
            if (response.is_followed) {
                btn.textContent = 'Following';
                btn.classList.add('following');
                btn.setAttribute('data-following', 'true');
            } else {
                btn.textContent = 'Follow';
                btn.classList.remove('following');
                btn.setAttribute('data-following', 'false');
            }
        });
        // Optional: Re-render profile stats to show updated following count
        fetchAndRenderUserProfile(); 

    } catch (error) { /* Error handled in apiFetch */ }
};

const handleCreateComment = async (e) => {
    const sendBtn = e.currentTarget;
    const postId = sendBtn.dataset.postId;
    const commentInput = sendBtn.previousElementSibling;
    const text = commentInput.value.trim();

    if (!text) return;

    try {
        const newComment = await apiFetch(`posts/${postId}/add_comment/`, 'POST', { text });
        
        const postCard = sendBtn.closest('.post-card');
        const commentsSection = postCard.querySelector('.comments-section');
        
        // Append the new comment to the display
        const newCommentElement = document.createElement('div');
        newCommentElement.innerHTML = createCommentHTML(newComment);
        
        // Insert just before the input container
        commentsSection.insertBefore(newCommentElement.firstChild, sendBtn.closest('.comment-input'));

        commentInput.value = '';
        const countSpan = postCard.querySelector('.comment-toggle .comment-count');
        countSpan.textContent = parseInt(countSpan.textContent) + 1;
        
    } catch (error) { /* Error handled in apiFetch */ }
};

const handleCreatePost = async () => {
    const postInput = document.getElementById('new-post-input');
    const content = postInput.value.trim();
    
    if (!content) return;
    
    try {
        const newPost = await apiFetch('posts/', 'POST', { content });
        
        // Insert the new post card at the top of the feed (after the input card)
        const newPostHTML = createPostCardHTML(newPost);
        document.querySelector('.create-post-card').insertAdjacentHTML('afterend', newPostHTML);
        
        postInput.value = '';

        // Re-attach listeners (including for the new post)
        attachEventListeners();
        fetchAndRenderUserProfile(); // Update post count on profile

    } catch (error) { /* Error handled in apiFetch */ }
};

const handleCommentToggle = (e) => {
    const commentsSection = e.currentTarget.closest('.post-card').querySelector('.comments-section');
    commentsSection.style.display = commentsSection.style.display === 'block' ? 'none' : 'block';
};


// --- Initialization Functions ---

const attachEventListeners = () => {
    // Only attach once for the static post button
    document.getElementById('create-post-btn').onclick = handleCreatePost;

    // Attach/Re-attach handlers for dynamic content
    document.querySelectorAll('.like-btn').forEach(btn => {
        btn.onclick = handleLike;
    });

    document.querySelectorAll('.follow-btn').forEach(btn => {
        btn.onclick = handleFollow;
    });

    document.querySelectorAll('.comment-toggle').forEach(btn => {
        btn.onclick = handleCommentToggle;
    });

    document.querySelectorAll('.create-comment-btn').forEach(btn => {
        btn.onclick = handleCreateComment;
    });
};

const fetchAndRenderUserProfile = async () => {
    try {
        const profile = await apiFetch('users/me/');
        window.currentUser = profile; // Store current user globally
        
        // Populate profile cards
        document.getElementById('my-profile-pic').src = profile.profile_picture || '/static/images/default-profile.jpg';
        document.getElementById('current-user-pic').src = profile.profile_picture || '/static/images/default-profile.jpg';
        document.getElementById('my-username').textContent = profile.username;
        document.getElementById('my-handle').textContent = `@${profile.username}`;
        document.getElementById('my-posts-count').textContent = profile.post_count.toLocaleString();
        document.getElementById('my-followers-count').textContent = profile.follower_count.toLocaleString();
        document.getElementById('my-following-count').textContent = profile.following_count.toLocaleString();

    } catch (error) {
        console.warn('User not logged in or failed to fetch profile.');
        window.currentUser = null;
        // Display generic/login-prompt
        const profileDisplay = document.getElementById('user-profile-display');
        if (profileDisplay) profileDisplay.innerHTML = '<h4>Please Log In</h4><p class="muted-text">Login to see your profile and interact.</p>';
    }
};

const fetchAndRenderPosts = async () => {
    try {
        document.getElementById('loading-message').style.display = 'none';

        const posts = await apiFetch('posts/');
        
        // Remove existing posts
        POST_FEED.querySelectorAll('.post-card').forEach(p => p.remove());

        if (posts.length === 0) {
            POST_FEED.insertAdjacentHTML('beforeend', '<p class="muted-text">No posts available yet. Be the first to post!</p>');
            return;
        }

        posts.forEach(post => {
            POST_FEED.insertAdjacentHTML('beforeend', createPostCardHTML(post));
        });

        attachEventListeners(); 

    } catch (error) {
        console.error('Error fetching posts:', error);
        POST_FEED.insertAdjacentHTML('beforeend', '<p style="color:red;">Failed to load posts. Check server/network connection.</p>');
    }
};

const fetchAndRenderSuggestions = async () => {
    try {
        // Fetch all users for suggestions
        const allUsers = await apiFetch('users/'); 

        SUGGESTIONS_LIST.innerHTML = ''; 
        
        const suggestedUsers = allUsers.filter(user => 
            // Filter out the current user and users already followed (if we had a detailed API)
            !window.currentUser || (user.id !== window.currentUser.id)
        );

        if (suggestedUsers.length === 0) {
             SUGGESTIONS_LIST.innerHTML = '<p class="muted-text">No suggestions available.</p>';
             return;
        }

        suggestedUsers.slice(0, 3).forEach(user => {
            SUGGESTIONS_LIST.insertAdjacentHTML('beforeend', createSuggestionItemHTML(user));
        });

        attachEventListeners(); 

    } catch (error) {
        console.error('Error fetching suggestions:', error);
        SUGGESTIONS_LIST.innerHTML = '<p class="muted-text">Failed to load suggestions.</p>';
    }
};


// --- Run on DOM Load ---
document.addEventListener('DOMContentLoaded', () => {
    fetchAndRenderUserProfile();
    fetchAndRenderPosts();
    fetchAndRenderSuggestions();
});