package com.dxc.banking.cards;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.security.SecureRandom;

@RestController
@RequestMapping("/cards")
public class CardController {

    private final CardRepository cardRepository;
    private final SecureRandom random = new SecureRandom();

    public CardController(CardRepository cardRepository) {
        this.cardRepository = cardRepository;
    }

    @PostMapping
    public ResponseEntity<Card> createCard(@Valid @RequestBody CardRequest request) {
        String lastFour = String.format("%04d", random.nextInt(10_000));
        Card card = new Card(request.accountId(), "**** **** **** " + lastFour, request.dailyLimit());
        card = cardRepository.save(card);
        return ResponseEntity.created(URI.create("/cards/" + card.getId())).body(card);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Card> getCard(@PathVariable Long id) {
        return cardRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/block")
    public ResponseEntity<Card> blockCard(@PathVariable Long id) {
        return cardRepository.findById(id)
                .map(card -> {
                    card.block();
                    return ResponseEntity.ok(cardRepository.save(card));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
