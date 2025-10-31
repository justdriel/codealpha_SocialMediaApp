# core/serializers.py
# core/serializers.py

from rest_framework import serializers
from .models import Post, Comment, Like, Follow, UserProfile
from django.contrib.auth.models import User

class UserSerializer(serializers.ModelSerializer):
    profile_picture = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'profile_picture']

    def get_profile_picture(self, obj):
        try:
            return obj.profile.profile_picture
        except UserProfile.DoesNotExist:
            return None 

class CommentSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ['id', 'user', 'text', 'created_at']
        read_only_fields = ['user', 'created_at']

class PostSerializer(serializers.ModelSerializer):
    author = UserSerializer(read_only=True)
    comments = CommentSerializer(many=True, read_only=True)
    like_count = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()
    is_followed = serializers.SerializerMethodField()

    class Meta:
        model = Post
        fields = ['id', 'author', 'content', 'created_at', 'like_count', 'is_liked', 'is_followed', 'comments']

    # --- Calculation Fields ---
    def get_like_count(self, obj):
        return obj.likes.count()

    def get_is_liked(self, obj):
        user = self.context['request'].user
        return user.is_authenticated and Like.objects.filter(post=obj, user=user).exists()
    
    def get_is_followed(self, obj):
        user = self.context['request'].user
        return user.is_authenticated and user != obj.author and Follow.objects.filter(follower=user, followed=obj.author).exists()
