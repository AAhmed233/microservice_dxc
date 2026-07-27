package com.dxc.banking.cards;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/cards")
public class CardController {

    private final CardRepository cardRepository;
    private final CardNumberGenerator cardNumberGenerator;
    private final AccountsClient accountsClient;

    public CardController(CardRepository cardRepository, CardNumberGenerator cardNumberGenerator,
                           AccountsClient accountsClient) {
        this.cardRepository = cardRepository;
        this.cardNumberGenerator = cardNumberGenerator;
        this.accountsClient = accountsClient;
    }

    @GetMapping
    public ResponseEntity<List<Card>> listCards(@RequestParam(required = false) Long accountId,
                                                  @AuthenticationPrincipal Jwt jwt) {
        boolean admin = Roles.isAdmin(jwt);

        if (accountId != null) {
            if (!admin && !accountsClient.isAccessible(accountId, jwt.getTokenValue())) {
                return ResponseEntity.status(403).build();
            }
            return ResponseEntity.ok(cardRepository.findAllByAccountIdOrderByIdDesc(accountId));
        }

        if (admin) {
            return ResponseEntity.ok(cardRepository.findAllByOrderByIdDesc());
        }

        List<Long> myAccountIds = accountsClient.myAccountIds(jwt.getTokenValue());
        if (myAccountIds.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(cardRepository.findAllByAccountIdInOrderByIdDesc(myAccountIds));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Card> createCard(@Valid @RequestBody CardRequest request) {
        Card card = new Card(request.accountId(), cardNumberGenerator.generateMasked(), request.dailyLimit());
        card = cardRepository.save(card);
        return ResponseEntity.created(URI.create("/cards/" + card.getId())).body(card);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Card> getCard(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return cardRepository.findById(id)
                .filter(c -> Roles.isAdmin(jwt) || accountsClient.isAccessible(c.getAccountId(), jwt.getTokenValue()))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/block")
    public ResponseEntity<Card> blockCard(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return cardRepository.findById(id)
                .filter(c -> Roles.isAdmin(jwt) || accountsClient.isAccessible(c.getAccountId(), jwt.getTokenValue()))
                .map(card -> {
                    card.block();
                    return ResponseEntity.ok(cardRepository.save(card));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
