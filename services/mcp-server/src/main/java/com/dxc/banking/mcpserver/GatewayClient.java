package com.dxc.banking.mcpserver;

import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;

/**
 * Seul point de sortie du serveur MCP vers le reste de la stack : passe systematiquement par la
 * gateway HAProxy avec le token de l'utilisateur reel. Aucun acces base de donnees ici -- toute
 * validation (JWT, role, propriete, prerequis metier) est faite par le microservice cible, comme
 * pour n'importe quel autre client de l'API.
 */
@Component
public class GatewayClient {

    private final RestClient restClient;

    public GatewayClient() {
        this.restClient = RestClient.builder().baseUrl("http://haproxy:8080").build();
    }

    public String get(String path, String bearerToken) {
        try {
            return restClient.get()
                    .uri(path)
                    .header("Authorization", "Bearer " + bearerToken)
                    .retrieve()
                    .body(String.class);
        } catch (HttpStatusCodeException e) {
            return errorMessage(e);
        }
    }

    public String post(String path, String bearerToken, Object body) {
        try {
            return restClient.post()
                    .uri(path)
                    .header("Authorization", "Bearer " + bearerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);
        } catch (HttpStatusCodeException e) {
            return errorMessage(e);
        }
    }

    public String postNoBody(String path, String bearerToken) {
        try {
            return restClient.post()
                    .uri(path)
                    .header("Authorization", "Bearer " + bearerToken)
                    .retrieve()
                    .body(String.class);
        } catch (HttpStatusCodeException e) {
            return errorMessage(e);
        }
    }

    private String errorMessage(HttpStatusCodeException e) {
        return "Action refusee par l'application (HTTP " + e.getStatusCode().value() + "): "
                + e.getResponseBodyAsString();
    }
}
