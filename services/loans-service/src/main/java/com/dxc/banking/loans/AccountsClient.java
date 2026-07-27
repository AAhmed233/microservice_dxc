package com.dxc.banking.loans;

import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.util.Arrays;
import java.util.List;

@Component
public class AccountsClient {

    private final RestClient restClient;

    public AccountsClient() {
        this.restClient = RestClient.builder().baseUrl("http://accounts-service:8081").build();
    }

    /**
     * An account is accessible to the caller if accounts-service returns it for their token:
     * either they own it, or they hold ROLE_ADMIN (accounts-service applies that rule itself).
     */
    public boolean isAccessible(Long accountId, String bearerToken) {
        try {
            restClient.get()
                    .uri("/accounts/{id}", accountId)
                    .header("Authorization", "Bearer " + bearerToken)
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (HttpClientErrorException.NotFound | HttpClientErrorException.Forbidden e) {
            return false;
        }
    }

    public List<Long> myAccountIds(String bearerToken) {
        AccountIdOnly[] accounts = restClient.get()
                .uri("/accounts")
                .header("Authorization", "Bearer " + bearerToken)
                .retrieve()
                .body(AccountIdOnly[].class);
        return accounts == null ? List.of() : Arrays.stream(accounts).map(AccountIdOnly::id).toList();
    }
}
