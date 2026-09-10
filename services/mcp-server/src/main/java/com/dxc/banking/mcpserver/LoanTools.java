package com.dxc.banking.mcpserver;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

@Service
public class LoanTools {

    private final GatewayClient gatewayClient;

    public LoanTools(GatewayClient gatewayClient) {
        this.gatewayClient = gatewayClient;
    }

    @McpTool(description = "Simule/cree un pret pour un compte. Reserve aux administrateurs (comme dans l'application) -- refuse pour un utilisateur standard.")
    public String createLoan(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken,
            @McpToolParam(description = "Identifiant du compte beneficiaire du pret", required = true) Long accountId,
            @McpToolParam(description = "Montant du pret", required = true) BigDecimal principal,
            @McpToolParam(description = "Taux d'interet annuel en pourcentage (ex: 5 pour 5%, pas 0.05)", required = true) BigDecimal annualInterestRate,
            @McpToolParam(description = "Duree du pret en mois", required = true) Integer termMonths) {
        return gatewayClient.post("/loans", bearerToken,
                new LoanRequestBody(accountId, principal, annualInterestRate, termMonths));
    }

    @McpTool(description = "Consulte un pret par son identifiant. Refuse si le compte associe n'appartient pas a l'utilisateur du token.")
    public String getLoan(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken,
            @McpToolParam(description = "Identifiant du pret", required = true) Long loanId) {
        return gatewayClient.get("/loans/" + loanId, bearerToken);
    }

    private record LoanRequestBody(Long accountId, BigDecimal principal, BigDecimal annualInterestRate, Integer termMonths) {
    }

    @McpTool(description = "Liste les prets de l'utilisateur du token. Lecture seule. Aucun identifiant n'est requis : le service determine lui-meme les comptes du porteur du token et ne renvoie que les prets qui lui appartiennent.")
    public String listMyLoans(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken) {
        return gatewayClient.get("/loans", bearerToken);
    }
}
