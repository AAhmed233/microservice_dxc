package com.dxc.banking.payments;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/**
 * Corrige le statut d'un paiement marque SENT de maniere optimiste a la
 * creation, quand le controle autoritaire d'accounts-service l'a en realite
 * rejete (ex : solde insuffisant constate sous verrou). Sans ce correctif,
 * le paiement restait SENT alors qu'aucun argent n'avait ete deplace.
 */
@Component
public class PaymentFailedEventListener {

    private static final Logger log = LoggerFactory.getLogger(PaymentFailedEventListener.class);

    private final PaymentRepository paymentRepository;

    public PaymentFailedEventListener(PaymentRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    @RabbitListener(queues = "${payments.queue.failed}")
    public void onPaymentFailed(PaymentFailedEvent event) {
        log.warn("Received payment.failed event: {}", event);
        paymentRepository.findById(event.paymentId()).ifPresent(payment -> {
            payment.markFailed();
            paymentRepository.save(payment);
        });
    }
}
