package io.ahara.linkdrop.auth

interface AuthRepository {
    fun freshBearerToken(forceRefresh: Boolean = false): String?
    fun hasFreshToken(): Boolean
    fun clearSession()
}

class StoredTokenAuthRepository(
    private val tokenStore: AuthTokenStore,
) : AuthRepository {
    override fun freshBearerToken(forceRefresh: Boolean): String? {
        val tokens = tokenStore.read() ?: return null
        if (forceRefresh || !tokens.isFresh()) {
            return null
        }
        return tokens.accessToken
    }

    override fun hasFreshToken(): Boolean =
        tokenStore.read()?.isFresh() == true

    override fun clearSession() {
        tokenStore.clear()
    }
}
