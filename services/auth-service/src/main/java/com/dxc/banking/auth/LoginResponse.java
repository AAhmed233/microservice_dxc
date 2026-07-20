package com.dxc.banking.auth;

public record LoginResponse(String accessToken, String tokenType, long expiresInSeconds) {
}
