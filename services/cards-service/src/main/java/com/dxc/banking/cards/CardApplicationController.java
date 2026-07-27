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
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/card-requests")
public class CardApplicationController {

    private final CardApplicationRepository cardApplicationRepository;
    private final CardRepository cardRepository;
    private final CardNumberGenerator cardNumberGenerator;
    private final AccountsClient accountsClient;

    public CardApplicationController(CardApplicationRepository cardApplicationRepository, CardRepository cardRepository,
                                      CardNumberGenerator cardNumberGenerator, AccountsClient accountsClient) {
        this.cardApplicationRepository = cardApplicationRepository;
        this.cardRepository = cardRepository;
        this.cardNumberGenerator = cardNumberGenerator;
        this.accountsClient = accountsClient;
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody CardRequest request, @AuthenticationPrincipal Jwt jwt) {
        if (!Roles.isAdmin(jwt) && !accountsClient.isAccessible(request.accountId(), jwt.getTokenValue())) {
            return ResponseEntity.status(403).body("Ce compte ne vous appartient pas");
        }
        CardApplication application = cardApplicationRepository.save(
                new CardApplication(jwt.getSubject(), request.accountId(), request.dailyLimit()));
        return ResponseEntity.created(URI.create("/card-requests/" + application.getId())).body(application);
    }

    @GetMapping("/mine")
    public List<CardApplication> mine(@AuthenticationPrincipal Jwt jwt) {
        return cardApplicationRepository.findAllByOwnerUsernameOrderByIdDesc(jwt.getSubject());
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<CardApplication> listAll() {
        return cardApplicationRepository.findAllByOrderByIdDesc();
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> approve(@PathVariable Long id, @Valid @RequestBody ApproveCardRequest request) {
        return cardApplicationRepository.findById(id)
                .filter(a -> a.getStatus() == CardApplication.Status.PENDING)
                .<ResponseEntity<?>>map(application -> {
                    Card card = cardRepository.save(new Card(application.getAccountId(),
                            cardNumberGenerator.generateMasked(), request.dailyLimit()));
                    application.approve(card.getId());
                    return ResponseEntity.ok(cardApplicationRepository.save(application));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CardApplication> reject(@PathVariable Long id) {
        return cardApplicationRepository.findById(id)
                .filter(a -> a.getStatus() == CardApplication.Status.PENDING)
                .map(application -> {
                    application.reject();
                    return ResponseEntity.ok(cardApplicationRepository.save(application));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
