package com.dxc.banking.payments;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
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
@RequestMapping("/payments")
public class PaymentController {

    private final PaymentRepository paymentRepository;
    private final PaymentEventPublisher paymentEventPublisher;
    private final BeneficiaryRepository beneficiaryRepository;
    private final AccountsClient accountsClient;

    public PaymentController(PaymentRepository paymentRepository, PaymentEventPublisher paymentEventPublisher,
                              BeneficiaryRepository beneficiaryRepository, AccountsClient accountsClient) {
        this.paymentRepository = paymentRepository;
        this.paymentEventPublisher = paymentEventPublisher;
        this.beneficiaryRepository = beneficiaryRepository;
        this.accountsClient = accountsClient;
    }

    @GetMapping
    public ResponseEntity<List<Payment>> listPayments(@RequestParam(required = false) Long accountId,
                                                        @AuthenticationPrincipal Jwt jwt) {
        boolean admin = Roles.isAdmin(jwt);

        if (accountId != null) {
            if (!admin && !accountsClient.isAccessible(accountId, jwt.getTokenValue())) {
                return ResponseEntity.status(403).build();
            }
            return ResponseEntity.ok(paymentRepository.findAllByFromAccountIdOrToAccountIdOrderByIdDesc(accountId, accountId));
        }

        if (admin) {
            return ResponseEntity.ok(paymentRepository.findAllByOrderByIdDesc());
        }

        List<Long> myAccountIds = accountsClient.myAccountIds(jwt.getTokenValue());
        if (myAccountIds.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(
                paymentRepository.findAllByFromAccountIdInOrToAccountIdInOrderByIdDesc(myAccountIds, myAccountIds));
    }

    @PostMapping
    public ResponseEntity<?> createPayment(@Valid @RequestBody PaymentRequest request, @AuthenticationPrincipal Jwt jwt) {
        if (!Roles.isAdmin(jwt) && !accountsClient.isAccessible(request.fromAccountId(), jwt.getTokenValue())) {
            return ResponseEntity.status(403).body("Ce compte ne vous appartient pas");
        }

        return beneficiaryRepository.findByIdAndOwnerUsername(request.beneficiaryId(), jwt.getSubject())
                .<ResponseEntity<?>>map(beneficiary -> {
                    Payment payment = new Payment(request.fromAccountId(), beneficiary.getAccountId(), request.amount());
                    payment = paymentRepository.save(payment);

                    paymentEventPublisher.publishPaymentCreated(payment);
                    payment.markSent();
                    payment = paymentRepository.save(payment);

                    return ResponseEntity.created(URI.create("/payments/" + payment.getId())).body(payment);
                })
                .orElseGet(() -> ResponseEntity.badRequest().body("Bénéficiaire introuvable"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Payment> getPayment(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return paymentRepository.findById(id)
                .filter(p -> Roles.isAdmin(jwt)
                        || accountsClient.isAccessible(p.getFromAccountId(), jwt.getTokenValue())
                        || accountsClient.isAccessible(p.getToAccountId(), jwt.getTokenValue()))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
