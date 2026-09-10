package com.dxc.banking.payments;

import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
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

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/payments")
public class PaymentController {

    private static final Logger log = LoggerFactory.getLogger(PaymentController.class);

    private final PaymentRepository paymentRepository;
    private final PaymentEventPublisher paymentEventPublisher;
    private final BeneficiaryRepository beneficiaryRepository;
    private final AccountsClient accountsClient;

    @Value("${payments.transfer.max-amount:50000}")
    private BigDecimal ownTransferMaxAmount;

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

        // 🔒 Premier controle, synchrone : retour immediat et clair a l'utilisateur.
        // Le controle AUTORITAIRE (sous verrou, contre les conditions de course)
        // reste dans AccountBalanceService.applyPayment cote accounts-service :
        // celui-ci ne remplace pas cet autre controle, il le complete.
        if (insufficientFunds(request.fromAccountId(), request.amount(), jwt.getTokenValue())) {
            log.warn("Paiement rejete (solde insuffisant) user={} fromAccountId={} amount={}",
                    jwt.getSubject(), request.fromAccountId(), request.amount());
            return ResponseEntity.status(409).body("Solde insuffisant pour effectuer ce virement");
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

    /**
     * Virement entre deux comptes du MEME utilisateur (pas de beneficiaire).
     * Les deux comptes doivent etre accessibles a l'appelant : jamais de
     * confiance dans un accountId recu sans le revalider aupres d'accounts-service.
     */
    @PostMapping("/own-transfer")
    public ResponseEntity<?> createOwnTransfer(@Valid @RequestBody OwnTransferRequest request,
                                                @AuthenticationPrincipal Jwt jwt) {
        String username = jwt.getSubject();
        boolean admin = Roles.isAdmin(jwt);
        String token = jwt.getTokenValue();

        if (request.fromAccountId().equals(request.toAccountId())) {
            log.warn("Own-transfer rejete (meme compte) user={} accountId={}", username, request.fromAccountId());
            return ResponseEntity.badRequest().body("Le compte source et le compte destination doivent être différents");
        }

        if (!admin && !accountsClient.isAccessible(request.fromAccountId(), token)) {
            log.warn("Own-transfer rejete (source non accessible) user={} fromAccountId={}", username, request.fromAccountId());
            return ResponseEntity.status(403).body("Ce compte ne vous appartient pas");
        }
        if (!admin && !accountsClient.isAccessible(request.toAccountId(), token)) {
            log.warn("Own-transfer rejete (destination non accessible) user={} toAccountId={}", username, request.toAccountId());
            return ResponseEntity.status(403).body("Le compte destination ne vous appartient pas");
        }

        if (request.amount().compareTo(ownTransferMaxAmount) > 0) {
            log.warn("Own-transfer rejete (limite depassee) user={} amount={} limit={}", username, request.amount(), ownTransferMaxAmount);
            return ResponseEntity.badRequest().body("Le montant dépasse la limite autorisée de " + ownTransferMaxAmount);
        }

        if (insufficientFunds(request.fromAccountId(), request.amount(), token)) {
            log.warn("Own-transfer rejete (solde insuffisant) user={} fromAccountId={} amount={}", username, request.fromAccountId(), request.amount());
            return ResponseEntity.status(409).body("Solde insuffisant pour effectuer ce virement");
        }

        Payment payment = new Payment(request.fromAccountId(), request.toAccountId(), request.amount());
        payment = paymentRepository.save(payment);

        paymentEventPublisher.publishPaymentCreated(payment);
        payment.markSent();
        payment = paymentRepository.save(payment);

        log.info("Own-transfer execute paymentId={} user={} from={} to={} amount={}",
                payment.getId(), username, request.fromAccountId(), request.toAccountId(), request.amount());

        return ResponseEntity.created(URI.create("/payments/" + payment.getId())).body(payment);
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

    /**
     * Premiere ligne de defense, informative : si le solde ne peut pas etre lu
     * (panne reseau transitoire vers accounts-service, etc.), on n'y fait PAS
     * confiance pour bloquer -- l'accounts-service refera de toute facon le
     * controle, sous verrou, de maniere autoritaire au moment du debit reel.
     */
    private boolean insufficientFunds(Long accountId, BigDecimal amount, String bearerToken) {
        return accountsClient.currentBalance(accountId, bearerToken)
                .map(balance -> balance.compareTo(amount) < 0)
                .orElse(false);
    }
}
