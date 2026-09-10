package com.dxc.banking.mcpserver;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Service;

@Service
public class CardTools {

    private final GatewayClient gatewayClient;

    public CardTools(GatewayClient gatewayClient) {
        this.gatewayClient = gatewayClient;
    }

    @McpTool(description = "Consulte une carte bancaire par son identifiant. Refuse si la carte n'appartient pas a l'utilisateur du token.")
    public String getCard(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken,
            @McpToolParam(description = "Identifiant de la carte", required = true) Long cardId) {
        return gatewayClient.get("/cards/" + cardId, bearerToken);
    }

    @McpTool(description = "Bloque une carte bancaire (opposition). Refuse si la carte n'appartient pas a l'utilisateur du token.")
    public String blockCard(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken,
            @McpToolParam(description = "Identifiant de la carte a bloquer", required = true) Long cardId) {
        return gatewayClient.postNoBody("/cards/" + cardId + "/block", bearerToken);
    }

    @McpTool(description = "Liste les cartes bancaires de l'utilisateur du token. Lecture seule. Aucun identifiant n'est requis : le service determine lui-meme les comptes du porteur du token et ne renvoie que les cartes qui lui appartiennent.")
    public String listMyCards(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken) {
        return gatewayClient.get("/cards", bearerToken);
    }
}
